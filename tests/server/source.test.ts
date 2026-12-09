import { describe, expect, it, vi } from 'vitest';
import { feedUrl } from '../../src/server/adapters/cap.js';
import { createSachetSource } from '../../src/server/adapters/source.js';
import { capMessage, notice, now } from '../fixtures.js';

const listing = `<dd>Baramulla <a href="${notice.url}">Alert</a></dd>`;

describe('SACHET boundary', () => {
  it('shares one pending request per district, then refreshes after the TTL', async () => {
    let clock = now;
    const mocked = vi.fn<typeof fetch>(
      async (url) => new Response(String(url) === feedUrl ? listing : capMessage),
    );
    const source = createSachetSource(mocked, () => clock);
    const first = source('Baramulla');
    expect(source('Baramulla')).toBe(first);
    expect(await first).toEqual({ state: 'reachable', notices: [notice] });
    expect(mocked).toHaveBeenCalledTimes(2);
    clock += 60_001;
    expect(await source('Baramulla')).toMatchObject({ state: 'reachable' });
    expect(mocked).toHaveBeenCalledTimes(4);
    expect(await source('Kupwara')).toMatchObject({ state: 'reachable' });
    expect(mocked).toHaveBeenCalledTimes(6);
  });

  it('labels dropped records as partial and disables redirects to unknown hosts', async () => {
    const secondUrl = notice.url.replace('1796810711594011', '1796810711594012');
    const mocked = vi.fn<typeof fetch>(async (url) => {
      if (url === feedUrl) return new Response(listing + secondUrl);
      if (url === notice.url) return new Response(capMessage);
      return new Response(null, { status: 502 });
    });
    expect(await createSachetSource(mocked, () => now)('Baramulla')).toEqual({
      state: 'partial',
      notices: [notice],
    });
    expect(mocked).toHaveBeenCalledWith(secondUrl, {
      redirect: 'error',
      signal: expect.any(AbortSignal),
    });
  });

  it('recovers a failed public record with one retry under the same deadline', async () => {
    let requests = 0;
    const fetcher: typeof fetch = async (url) => {
      if (url === feedUrl) return new Response(listing);
      requests += 1;
      if (requests === 1) throw new TypeError('Temporary network error');
      return new Response(capMessage);
    };
    const source = createSachetSource(fetcher, () => now);
    expect(await source('Baramulla')).toEqual({ state: 'reachable', notices: [notice] });
    expect(requests).toBe(2);
  });

  it('returns partial for a refused record without retrying a permanent denial', async () => {
    const refused = notice.url.replace('1796810711594011', '1796810711594013');
    let attempts = 0;
    const fetcher: typeof fetch = async (url) => {
      if (url === feedUrl) return new Response(listing + refused);
      if (url === notice.url) return new Response(capMessage);
      attempts += 1;
      return new Response(null, { status: 403 });
    };
    expect(await createSachetSource(fetcher, () => now)('Baramulla')).toEqual({
      state: 'partial',
      notices: [notice],
    });
    expect(attempts).toBe(1);
  });

  it.each([
    new Response(null, { status: 503 }),
    new Response(null),
    new Response('<html>No alert entries</html>'),
    new Response(' '.repeat(512_001)),
  ])(
    'returns an unavailable snapshot rather than a source verdict on invalid listings',
    async (response) => {
      const request = vi.fn<typeof fetch>(async () => response.clone());
      const source = createSachetSource(request, () => now);
      expect(await source('Baramulla')).toEqual({ state: 'unavailable', notices: [] });
      await source('Baramulla');
      expect(request).toHaveBeenCalledTimes(2);
    },
  );

  it('withholds a verdict when the listing exists but the alert documents are invalid', async () => {
    const fetcher: typeof fetch = async (url) =>
      new Response(String(url) === feedUrl ? listing : '<html>Invalid</html>');
    const source = createSachetSource(fetcher, () => now);
    expect(await source('Baramulla')).toEqual({ state: 'unavailable', notices: [] });
  });
});
