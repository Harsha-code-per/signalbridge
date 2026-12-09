import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { HTTP } from './http-status.js';
import { listening } from './lib/logger.js';
import { app } from './runtime.js';

const port = Number(process.env['PORT'] || 8080);

app.use('/assets/*', async (context, next) => {
  await next();
  if (context.res.ok) context.header('Cache-Control', 'public, max-age=31536000, immutable');
});
app.get('*', serveStatic({ root: './dist/client' }));
app.get('/', serveStatic({ path: './dist/client/index.html' }));
app.get('/check', serveStatic({ path: './dist/client/index.html' }));
app.notFound((context) => context.text('Page not found.', HTTP.notFound));

serve({ fetch: app.fetch, hostname: '0.0.0.0', port }, (info) => {
  listening(info.port);
});
