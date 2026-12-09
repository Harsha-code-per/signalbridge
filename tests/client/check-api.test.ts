import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadExample, runCheck } from '../../src/client/check-api.js';
import { replayExample } from '../../src/server/features/replay.js';

function respond(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('check API client', () => {
  it('returns a validated result', async () => {
    respond(replayExample());
    expect(await loadExample(new AbortController().signal)).toMatchObject({ mode: 'replay' });
  });

  it('posts the request as JSON', async () => {
    respond(replayExample());
    await runCheck({ message: 'Avalanche advisory today', district: 'Baramulla' });
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe('/api/check');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(
      JSON.stringify({ message: 'Avalanche advisory today', district: 'Baramulla' }),
    );
  });

  it('surfaces the server’s safe error message', async () => {
    respond({ error: 'Live checking is busy.' }, 429);
    await expect(runCheck({ message: 'x'.repeat(10), district: 'Leh' })).rejects.toThrow(
      'Live checking is busy.',
    );
  });

  it('falls back to a generic message when the error body is not usable', async () => {
    respond('not an object', 502);
    await expect(runCheck({ message: 'x'.repeat(10), district: 'Leh' })).rejects.toThrow(
      'Could not finish the check. Try again.',
    );
  });

  it('rejects a response that does not match the contract', async () => {
    respond({ mode: 'live' });
    await expect(loadExample(new AbortController().signal)).rejects.toThrow('unexpected result');
  });
});
