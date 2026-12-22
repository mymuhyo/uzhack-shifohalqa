/** Keep the message out: Postgres and Zod errors can repeat patient input in it. */
function describe(error: unknown): { name: string; code?: string; at?: string[] } {
  if (!(error instanceof Error)) return { name: typeof error };
  const code = (error as { code?: unknown }).code;
  const at = error.stack
    ?.split('\n')
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 4)
    .map((line) => line.trim());
  return {
    name: error.name,
    ...(typeof code === 'string' || typeof code === 'number' ? { code: String(code) } : {}),
    ...(at?.length ? { at } : {}),
  };
}

/** One JSON line per caught server error, so a 503 leaves a trace without leaking patient data. */
export function logServerError(scope: string, error: unknown): void {
  // Next.js uses thrown errors with a digest for redirects and dynamic rendering. They are not failures.
  if (typeof (error as { digest?: unknown } | null)?.digest === 'string') return;
  console.error(JSON.stringify({ level: 'error', scope, ...describe(error) }));
}

/** `.catch()` handler that logs the failure and continues with a fallback value. */
export function loggedFallback<T>(scope: string, fallback: T): (error: unknown) => T {
  return (error) => {
    logServerError(scope, error);
    return fallback;
  };
}
