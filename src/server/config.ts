/** The only module that reads the process environment. Everything else receives plain values. */
export interface Config {
  geminiKey: string | undefined;
  model: string;
  port: number;
}

const defaultModel = 'gemini-3.5-flash-lite';
const defaultPort = 8080;
const maxPort = 65_535;

/** An environment value, with an empty string treated the same as an unset one. */
function present(value: string | undefined): string | undefined {
  return value === '' ? undefined : value;
}

/** Read and validate settings once, failing fast on a malformed PORT. */
export function loadConfig(environment: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(present(environment.PORT) ?? defaultPort);
  if (!Number.isInteger(port) || port < 1 || port > maxPort) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  return {
    geminiKey: present(environment.GEMINI_API_KEY),
    model: present(environment.GEMINI_MODEL) ?? defaultModel,
    port,
  };
}
