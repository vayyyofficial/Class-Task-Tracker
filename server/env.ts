export function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Reads a server-side environment variable portably across Node.js (`process.env`),
 * Netlify Functions v1/v2 (`process.env` & `Netlify.env.get`), and local `.env`.
 */
export function readServerEnv(...keys: string[]): string {
  const netlifyEnv = (
    globalThis as { Netlify?: { env?: { get?: (name: string) => string | undefined } } }
  ).Netlify?.env;

  for (const key of keys) {
    const fromProcess = typeof process !== 'undefined' ? process.env?.[key] : undefined;
    if (fromProcess) {
      const cleaned = stripSurroundingQuotes(fromProcess);
      if (cleaned) return cleaned;
    }

    if (netlifyEnv && typeof netlifyEnv.get === 'function') {
      const fromNetlify = netlifyEnv.get(key);
      if (fromNetlify) {
        const cleaned = stripSurroundingQuotes(fromNetlify);
        if (cleaned) return cleaned;
      }
    }
  }

  return '';
}
