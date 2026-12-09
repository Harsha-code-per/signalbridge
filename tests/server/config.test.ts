import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/server/config.js';

describe('loadConfig', () => {
  it('uses defaults and treats an empty key as absent', () => {
    expect(loadConfig({ GEMINI_API_KEY: '' })).toEqual({
      geminiKey: undefined,
      model: 'gemini-3.5-flash-lite',
      port: 8080,
      limits: { checksPerMinute: 12, checksPerClient: 4, parallelChecks: 6 },
    });
  });

  it('reads the key, model and port from the environment', () => {
    expect(
      loadConfig({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-test-1', PORT: '3000' }),
    ).toEqual({
      geminiKey: 'k',
      model: 'gemini-test-1',
      port: 3000,
      limits: { checksPerMinute: 12, checksPerClient: 4, parallelChecks: 6 },
    });
  });

  it.each(['abc', '0', '70000', '80.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow('PORT must be');
  });

  it('reads rate budgets and rejects malformed ones', () => {
    const { limits } = loadConfig({ CHECKS_PER_MINUTE: '30', CHECKS_PER_CLIENT: '2' });
    expect(limits).toEqual({ checksPerMinute: 30, checksPerClient: 2, parallelChecks: 6 });
    expect(() => loadConfig({ PARALLEL_CHECKS: '0' })).toThrow('PARALLEL_CHECKS must be');
  });

  it.each(['GPT-4', 'gemini 3', '../x'])('rejects GEMINI_MODEL=%s', (model) => {
    expect(() => loadConfig({ GEMINI_MODEL: model })).toThrow('GEMINI_MODEL must be');
  });
});
