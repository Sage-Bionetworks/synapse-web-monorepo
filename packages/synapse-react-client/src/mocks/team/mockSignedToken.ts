/**
 * Serializes and hex-encodes a signed token the way Synapse puts it in an email link, for tests and stories. Any JSON
 * value is accepted, so tests can also build malformed tokens.
 */
export function encodeSignedToken(token: unknown): string {
  return Array.from(new TextEncoder().encode(JSON.stringify(token)), byte =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}
