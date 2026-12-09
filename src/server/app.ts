import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { safeParse } from 'zod/mini';
import { checkRequestSchema, type CheckResult } from '../shared/contracts.js';
import { findPlace } from '../shared/districts.js';
import type { Extractor } from './extraction.js';
import { warn } from './lib/logger.js';
import { replayExample } from './replay.js';
import type { SourceSnapshot } from './source.js';
import { verifyClaim } from './verification.js';

const requestBytes = 12_000;
const requestWindow = 60_000;
const requestBudget = 12;
const parallelBudget = 6;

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
    return false;
  }
}

/** Bound model usage per process. Run a single instance for the public demonstration. */
function modelBudget(clock: () => number) {
  let windowStarted = clock();
  let requests = 0;
  let active = 0;
  return (): (() => void) | null => {
    const now = clock();
    if (now - windowStarted >= requestWindow) {
      windowStarted = now;
      requests = 0;
    }
    if (requests >= requestBudget || active >= parallelBudget) return null;
    requests += 1;
    active += 1;
    return () => {
      active -= 1;
    };
  };
}

/** Register the public HTTP contract with bounded input, source and model boundaries. */
export function createApp({ extractor, source, clock = Date.now }: Dependencies) {
  const app = new Hono();
  const reserve = modelBudget(clock);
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
        context.json({ error: 'This message exceeds the request size limit.' }, 413),
    }),
  );
  app.post('/api/check', async (context) => {
    if (
      context.req.header('sec-fetch-site') === 'cross-site' ||
      !allowedOrigin(context.req.header('origin'), context.req.url)
    ) {
      return context.json({ error: 'Open SignalBridge directly to check a message.' }, 403);
    }
    const contentType = context.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (contentType !== 'application/json')
      return context.json({ error: 'Send the message as JSON.' }, 415);
    const input: unknown = await context.req.json().catch(() => undefined);
    const parsed = safeParse(checkRequestSchema, input);
    if (!parsed.success)
      return context.json({ error: 'Enter a message and select a supported district.' }, 400);
    const place = findPlace(parsed.data.district);
    if (!place) return context.json({ error: 'Select a supported district.' }, 400);
    if (!extractor)
      return context.json(
        { error: 'Live checking is unavailable. You can still explore the example.' },
        503,
      );

    const release = reserve();
    if (!release) {
      context.header('Retry-After', '30');
      return context.json({ error: 'Live checking is busy. Try again in 30 seconds.' }, 429);
    }

    const now = clock();
    try {
      const [claims, snapshot] = await Promise.all([
        extractor.extract(parsed.data, now),
        source(place.district),
      ]);
      const result: CheckResult = {
        mode: 'live',
        checkedAt: new Date(now).toISOString(),
        ...place,
        model: extractor.model,
        sourceStatus: snapshot.state,
        claims: claims.map((claim) => verifyClaim(claim, { place, now, source: snapshot })),
      };
      return context.json(result);
    } catch (failure) {
      const type = failure instanceof Error ? failure.name : 'Error';
      const status =
        failure instanceof Error && 'status' in failure && typeof failure.status === 'number'
          ? failure.status
          : 0;
      warn('live_check_failed', { type, status });
      if (status === 429) {
        context.header('Retry-After', '60');
        return context.json(
          { error: 'Gemini reached its free-tier quota. Try later or open the archived example.' },
          429,
        );
      }
      return context.json(
        { error: 'The live check could not finish. Try again, or open the archived example.' },
        502,
      );
    } finally {
      release();
    }
  });
  return app;
}
