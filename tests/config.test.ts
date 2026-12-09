import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/server/config.js';

describe('loadConfig', () => {
  it('uses defaults and treats an empty key as absent', () => {
    expect(loadConfig({ GEMINI_API_KEY: '' })).toEqual({
      geminiKey: undefined,
      model: 'gemini-3.5-flash-lite',
      port: 8080,
    });
  });

  it('reads the key, model and port from the environment', () => {
    expect(loadConfig({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', PORT: '3000' })).toEqual({
      geminiKey: 'k',
      model: 'm',
      port: 3000,
    });
  });

  it.each(['abc', '0', '70000', '80.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow('PORT must be');
  });
});
