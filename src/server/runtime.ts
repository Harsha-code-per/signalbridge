import { createApp } from './app.js';
import { createExtractor } from './extraction.js';
import { createSachetSource } from './source.js';

const key = process.env['GEMINI_API_KEY'];
const model = process.env['GEMINI_MODEL'] || 'gemini-3.5-flash-lite';

export const app = createApp({
  extractor: key ? createExtractor(key, model) : null,
  source: createSachetSource(),
});
