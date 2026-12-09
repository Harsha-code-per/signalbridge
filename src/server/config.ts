/** The only module that reads the process environment. Everything else receives plain values. */
export interface Limits {
  /** New live checks admitted per minute across all clients. */
  checksPerMinute: number;
  /** New live checks admitted per minute for one client. */
  checksPerClient: number;
  /** Live checks allowed to run at the same time. */
  parallelChecks: number;
}

export interface Config {
  geminiKey: string | undefined;
  model: string;
  port: number;
  limits: Limits;
}

/** Sized for the free Gemini tier. Override with the CHECKS_* environment variables. */
export const defaultLimits: Limits = { checksPerMinute: 12, checksPerClient: 4, parallelChecks: 6 };

const defaultModel = 'gemini-3.5-flash-lite';
const defaultPort = 8080;
const maxPort = 65_535;
const modelPattern = /^gemini-[a-z0-9][a-z0-9.-]*$/u;

/** An environment value, with an empty string treated the same as an unset one. */
function present(value: string | undefined): string | undefined {
  return value === '' ? undefined : value;
}

function positiveInteger(name: string, raw: string | undefined, fallback: number): number {
  const text = present(raw);
  if (text === undefined) return fallback;
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  return value;
}

/** Read and validate settings once, failing fast on a malformed value. */
export function loadConfig(environment: NodeJS.ProcessEnv = process.env): Config {
  const port = positiveInteger('PORT', environment.PORT, defaultPort);
  if (port > maxPort) throw new Error('PORT must be an integer between 1 and 65535');
  const model = present(environment.GEMINI_MODEL) ?? defaultModel;
  if (!modelPattern.test(model)) throw new Error('GEMINI_MODEL must be a Gemini model id');
  return {
    geminiKey: present(environment.GEMINI_API_KEY),
    model,
    port,
    limits: {
      checksPerMinute: positiveInteger(
        'CHECKS_PER_MINUTE',
        environment.CHECKS_PER_MINUTE,
        defaultLimits.checksPerMinute,
      ),
      checksPerClient: positiveInteger(
        'CHECKS_PER_CLIENT',
        environment.CHECKS_PER_CLIENT,
        defaultLimits.checksPerClient,
      ),
      parallelChecks: positiveInteger(
        'PARALLEL_CHECKS',
        environment.PARALLEL_CHECKS,
        defaultLimits.parallelChecks,
      ),
    },
  };
}
