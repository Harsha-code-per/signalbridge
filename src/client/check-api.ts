import { checkResultSchema, type CheckRequest, type CheckResult } from '../shared/contracts.js';

const checkTimeoutMs = 20_000;
const connectionFailure = 'The check took too long or lost its connection. Try again.';

/** A failure whose message was written for the user, so it is safe to show as it is. */
class CheckApiError extends Error {
  override name = 'CheckApiError';
}

/** The message to show for any failure; only a CheckApiError carries user-safe wording. */
export function failureMessage(error: unknown): string {
  return error instanceof CheckApiError ? error.message : connectionFailure;
}

async function readCheck(response: Response): Promise<CheckResult> {
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    if (
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
    ) {
      throw new CheckApiError(payload.error);
    }
    throw new CheckApiError('Could not finish the check. Try again.');
  }
  const data: unknown = await response.json();
  const result = checkResultSchema.safeParse(data);
  if (!result.success)
    throw new CheckApiError('The check returned an unexpected result. Try again.');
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
