/**
 * Release smoke check against a deployed SignalBridge.
 *   npm run smoke -- https://signalbridge-beta.vercel.app          (no model call)
 *   npm run smoke -- https://signalbridge-beta.vercel.app --live   (one real Gemini + SACHET check)
 */
const [base = 'http://127.0.0.1:8080', flag] = process.argv.slice(2);
const json = { 'Content-Type': 'application/json' };

async function expectStatus(label: string, request: Promise<Response>, status: number) {
  const response = await request;
  if (response.status !== status) {
    throw new Error(`${label}: expected ${String(status)}, got ${String(response.status)}`);
  }
  console.info(`ok  ${label} → ${String(status)}`);
  return response;
}

const post = (body: string, headers: Record<string, string> = json) =>
  fetch(`${base}/api/check`, { method: 'POST', headers, body });

await expectStatus('health', fetch(`${base}/api/health`), 200);
const example = await expectStatus('archived replay', fetch(`${base}/api/example`), 200);
const replay = (await example.json()) as { mode: string };
if (replay.mode !== 'replay') throw new Error('The archive endpoint must report mode "replay"');
await expectStatus('malformed JSON', post('{bad'), 400);
await expectStatus('wrong content type', post('x', { 'Content-Type': 'text/plain' }), 415);
await expectStatus(
  'cross-site origin',
  post('{}', { ...json, Origin: 'https://evil.example' }),
  403,
);

if (flag === '--live') {
  const message = 'Avalanche advisory for Baramulla today. Someone says all colleges are closed.';
  const response = await expectStatus(
    'live check',
    post(JSON.stringify({ message, district: 'Baramulla' }), { ...json, Origin: base }),
    200,
  );
  const result = (await response.json()) as { mode: string; claims: unknown[] };
  if (result.mode !== 'live' || result.claims.length === 0) throw new Error('Live check was empty');
  console.info(`ok  live check returned ${String(result.claims.length)} claim(s)`);
}
