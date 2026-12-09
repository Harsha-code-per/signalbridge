/** Log boundary failures without model responses, credentials, or forwarded text. */
export function warn(event: string, details: { status?: number; type?: string; count?: number }) {
  console.warn(JSON.stringify({ event, ...details }));
}

/** Report the listening port for the standalone Node runtime. */
export function listening(port: number) {
  console.info(JSON.stringify({ event: 'server_listening', port }));
}
