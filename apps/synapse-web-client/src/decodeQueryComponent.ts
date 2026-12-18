/** A query-string value from a place token as SynapseWebClient decoded it: `+` is a space, and a malformed escape is kept as typed. */
export function decodeQueryComponent(value: string): string {
  const withSpaces = value.replaceAll('+', ' ')
  try {
    return decodeURIComponent(withSpaces)
  } catch {
    return withSpaces
  }
}
