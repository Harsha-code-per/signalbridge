// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { SyntheticEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCheck } from '../../src/client/hooks/use-check.js';
import { replayExample } from '../../src/server/features/replay.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const submitEvent = { preventDefault: vi.fn() } as unknown as SyntheticEvent;

function reply(response: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(response));
}

async function submitCheck(result: { current: ReturnType<typeof useCheck> }) {
  act(() => {
    result.current.editMessage('Avalanche advisory for Baramulla today');
    result.current.editDistrict('Baramulla');
  });
  await act(async () => {
    await result.current.submit(submitEvent);
  });
}

describe('useCheck', () => {
  it('moves from idle to complete when a check succeeds', async () => {
    reply(() => Promise.resolve(Response.json(replayExample())));
    const { result } = renderHook(() => useCheck(false));
    expect(result.current.state.status).toBe('idle');
    await submitCheck(result);
    expect(result.current.state.status).toBe('complete');
  });

  it('shows the server’s safe message, and a generic one for network failures', async () => {
    reply(() =>
      Promise.resolve(Response.json({ error: 'Live checking is busy.' }, { status: 429 })),
    );
    const { result } = renderHook(() => useCheck(false));
    await submitCheck(result);
    expect(result.current.state).toEqual({ status: 'error', message: 'Live checking is busy.' });

    reply(() => Promise.reject(new TypeError('network down')));
    await submitCheck(result);
    expect(result.current.state).toMatchObject({
      message: expect.stringContaining('lost its connection'),
    });
  });

  it('clears the result and selection when the message or district changes', async () => {
    reply(() => Promise.resolve(Response.json(replayExample())));
    const { result } = renderHook(() => useCheck(false));
    await submitCheck(result);
    act(() => {
      result.current.select(1);
      result.current.editMessage('A different forward about heavy rain');
    });
    expect(result.current.state.status).toBe('idle');
    expect(result.current.selected).toBe(0);
  });

  it('loads the archived example on mount, or reports that it could not load', async () => {
    reply(() => Promise.resolve(Response.json(replayExample())));
    const loaded = renderHook(() => useCheck(true));
    expect(loaded.result.current.district).toBe('Baramulla');
    await waitFor(() => {
      expect(loaded.result.current.state.status).toBe('complete');
    });

    reply(() => Promise.reject(new TypeError('offline')));
    const failed = renderHook(() => useCheck(true));
    await waitFor(() => {
      expect(failed.result.current.state.status).toBe('error');
    });
  });
});
