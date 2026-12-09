import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { safeParse } from 'zod/mini';
import { checkRequestSchema } from '../shared/contracts.js';
import { findPlace } from '../shared/districts.js';
import type { Extractor } from './extraction.js';
import { HTTP } from './http-status.js';
import { warn } from './lib/logger.js';
import { replayExample } from './replay.js';
import type { SourceSnapshot } from './source.js';
import { createCheckService } from './features/check-message.js';

const requestBytes = 12_000;

interface Dependencies {
  extractor: Extractor | null;
  source(district: string): Promise<SourceSnapshot>;
  clock?: () => number;
}

function allowedOrigin(rawOrigin: string | undefined, requestUrl: string): boolean {
  if (!rawOrigin) return true;
  try {
    const origin = new URL(rawOrigin);
    return (
      (origin.protocol === 'https:' || origin.protocol === 'http:') &&
      origin.host === new URL(requestUrl).host
    );
  } catch {
    // An unparseable Origin header is treated as cross-site.
    return false;
  }
}

/** Register the public HTTP contract with bounded input, source and model boundaries. */
export function createApp({ extractor, source, clock = Date.now }: Dependencies) {
  const app = new Hono();
  const check = extractor ? createCheckService({ extractor, source, clock }) : null;
  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
      },
      permissionsPolicy: { camera: [], microphone: [], geolocation: [] },
      referrerPolicy: 'no-referrer',
    }),
  );
  app.use('/api/*', async (context, next) => {
    context.header('Cache-Control', 'no-store');
    await next();
  });
  app.get('/api/health', (context) =>
    context.json({ status: 'ok', geminiConfigured: Boolean(extractor) }),
  );
  app.get('/api/example', (context) => context.json(replayExample()));
  app.use(
    '/api/check',
    bodyLimit({
      maxSize: requestBytes,
      onError: (context) =>
        context.json(
          { error: 'This message exceeds the request size limit.' },
          HTTP.payloadTooLarge,
        ),
    }),
  );
  app.post('/api/check', async (context) => {
    if (
      context.req.header('sec-fetch-site') === 'cross-site' ||
      !allowedOrigin(context.req.header('origin'), context.req.url)
    ) {
      return context.json(
        { error: 'Open SignalBridge directly to check a message.' },
        HTTP.forbidden,
      );
    }
    const contentType = context.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (contentType !== 'application/json')
      return context.json({ error: 'Send the message as JSON.' }, HTTP.unsupportedMediaType);
    const input: unknown = await context.req.json().catch(() => undefined);
    const parsed = safeParse(checkRequestSchema, input);
    if (!parsed.success)
      return context.json(
        { error: 'Enter a message and select a supported district.' },
        HTTP.badRequest,
      );
    const place = findPlace(parsed.data.district);
    if (!place) return context.json({ error: 'Select a supported district.' }, HTTP.badRequest);
    if (!check)
      return context.json(
        { error: 'Live checking is unavailable. You can still explore the example.' },
        HTTP.serviceUnavailable,
      );

    const work = check(parsed.data, place);
    if (!work) {
      context.header('Retry-After', '30');
      return context.json(
        { error: 'Live checking is busy. Try again in 30 seconds.' },
        HTTP.tooManyRequests,
      );
    }

    try {
      return context.json(await work);
    } catch (failure) {
      const type = failure instanceof Error ? failure.name : 'Error';
      const status =
        failure instanceof Error && 'status' in failure && typeof failure.status === 'number'
          ? failure.status
          : 0;
      warn('live_check_failed', { type, status });
      if (status === HTTP.tooManyRequests) {
        context.header('Retry-After', '60');
        return context.json(
          { error: 'Gemini reached its free-tier quota. Try later or open the archived example.' },
          HTTP.tooManyRequests,
        );
      }
      return context.json(
        { error: 'The live check could not finish. Try again, or open the archived example.' },
        HTTP.badGateway,
      );
    }
  });
  return app;
}
