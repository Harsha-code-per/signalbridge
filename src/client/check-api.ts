import { checkResultSchema, type CheckRequest, type CheckResult } from '../shared/contracts.js';

const checkTimeoutMs = 20_000;

async function readCheck(response: Response): Promise<CheckResult> {
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    if (
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
    ) {
      throw new Error(payload.error);
    }
    throw new Error('Could not finish the check. Try again.');
  }
  const data: unknown = await response.json();
  const result = checkResultSchema.safeParse(data);
  if (!result.success) throw new Error('The check returned an unexpected result. Try again.');
  return result.data;
}

export async function runCheck(input: CheckRequest): Promise<CheckResult> {
  const response = await fetch('/api/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(checkTimeoutMs),
  });
  return readCheck(response);
}

export async function loadExample(signal: AbortSignal): Promise<CheckResult> {
  return readCheck(await fetch('/api/example', { signal }));
}
