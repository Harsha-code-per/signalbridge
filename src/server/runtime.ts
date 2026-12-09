import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createExtractor } from './adapters/extraction.js';
import { createSachetSource } from './adapters/source.js';

/** Configuration for this process, read once at startup. */
export const config = loadConfig();

export const app = createApp({
  extractor: config.geminiKey ? createExtractor(config.geminiKey, config.model) : null,
  source: createSachetSource(),
  limits: config.limits,
});
