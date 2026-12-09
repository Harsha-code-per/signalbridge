import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { safeParse } from 'zod/mini';
import { checkRequestSchema, type CheckRequest, type CheckResult } from '../shared/contracts.js';
import { findPlace, type Place } from '../shared/districts.js';
import type { Extractor } from './adapters/extraction.js';
import type { Limits } from './config.js';
import { HTTP } from './http-status.js';
import { warn } from './lib/logger.js';
import { replayExample } from './features/replay.js';
import type { SourceSnapshot } from './adapters/source.js';
import { createCheckService } from './features/check-message.js';

const requestBytes = 12_000;
const busyRetrySeconds = '30';
const quotaRetrySeconds = '60';

interface Dependencies {
  extractor: Extractor | null;
  source: (district: string) => Promise<SourceSnapshot>;
  clock?: () => number;
  limits?: Limits;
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

type CheckService = ReturnType<typeof createCheckService>;
type Screened = { response: Response } | { input: CheckRequest; place: Place };

const contentPolicy = {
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
};

function isCrossSite(context: Context): boolean {
  return (
    context.req.header('sec-fetch-site') === 'cross-site' ||
    !allowedOrigin(context.req.header('origin'), context.req.url)
  );
}

/** The caller as seen by the platform proxy: the last X-Forwarded-For hop, which the client cannot forge. */
function clientAddress(context: Context): string {
  const hops = context.req.header('x-forwarded-for')?.split(',') ?? [];
  return hops.map((hop) => hop.trim()).findLast(Boolean) ?? 'unknown';
}

function isJson(context: Context): boolean {
  const type = context.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
  return type === 'application/json';
}

/** Apply the origin, media-type and schema gates before any paid or remote work starts. */
async function screenRequest(context: Context): Promise<Screened> {
  const reject = (error: string, status: ContentfulStatusCode): Screened => ({
    response: context.json({ error }, status),
  });
  if (isCrossSite(context)) {
    return reject('Open SignalBridge directly to check a message.', HTTP.forbidden);
  }
  if (!isJson(context)) return reject('Send the message as JSON.', HTTP.unsupportedMediaType);

  const body: unknown = await context.req.json().catch(() => undefined);
  const parsed = safeParse(checkRequestSchema, body);
  if (!parsed.success) {
    return reject('Enter a message and select a supported district.', HTTP.badRequest);
  }
  const place = findPlace(parsed.data.district);
  if (!place) return reject('Select a supported district.', HTTP.badRequest);
  return { input: parsed.data, place };
}

/** The provider's HTTP status when the failure carries one, otherwise 0. */
function failureStatus(failure: unknown): number {
  return failure instanceof Error && 'status' in failure && typeof failure.status === 'number'
    ? failure.status
    : 0;
}

/** Map a failed live check to a safe message, logging only the error type and status. */
function failedCheck(context: Context, failure: unknown): Response {
  const status = failureStatus(failure);
  warn('live_check_failed', { type: failure instanceof Error ? failure.name : 'Error', status });
  if (status === HTTP.tooManyRequests) {
    context.header('Retry-After', quotaRetrySeconds);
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

async function settle(context: Context, work: Promise<CheckResult>): Promise<Response> {
  try {
    return context.json(await work);
  } catch (failure) {
    return failedCheck(context, failure);
  }
}

function checkHandler(check: CheckService | null) {
  return async (context: Context): Promise<Response> => {
    const screened = await screenRequest(context);
    if ('response' in screened) return screened.response;
    if (!check) {
      return context.json(
        { error: 'Live checking is unavailable. You can still explore the example.' },
        HTTP.serviceUnavailable,
      );
    }
    const work = check(screened.input, screened.place, clientAddress(context));
    if (!work) {
      context.header('Retry-After', busyRetrySeconds);
      return context.json(
        { error: `Live checking is busy. Try again in ${busyRetrySeconds} seconds.` },
        HTTP.tooManyRequests,
      );
    }
    return settle(context, work);
  };
}

/** Register the public HTTP contract with bounded input, source and model boundaries. */
export function createApp({ extractor, source, clock = Date.now, limits }: Dependencies) {
  const app = new Hono();
  const check = extractor
    ? createCheckService({ extractor, source, clock, ...(limits && { limits }) })
    : null;
  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: contentPolicy,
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
  app.post('/api/check', checkHandler(check));
  return app;
}
