// The parts of an RFC 3986 URI reference that java.net.URI exposes as scheme, raw authority and raw path. Parsed by
// hand rather than with URL, which drops default ports and normalizes paths
const URI_PATTERN = /^([a-z][a-z\d+.-]*):(?:\/\/([^/?#]*))?([^?#]*)/i

function parseAbsoluteUri(
  href: string | undefined,
): { scheme: string; authority?: string; path: string } | undefined {
  const match = href === undefined ? null : URI_PATTERN.exec(href)
  return match
    ? { scheme: match[1], authority: match[2], path: match[3] }
    : undefined
}

/**
 * The URL's route template, or undefined if it isn't an absolute hierarchical URL:
 * - `https://www.synapse.org/PasswordResetSignedToken:abc` → `/PasswordResetSignedToken:{token}`
 * - `https://www.synapse.org/Synapse:syn123/wiki/456` → `/Synapse:{token}`
 * - `https://www.synapse.org/` → `/`
 */
export function toUrlTemplate(href: string | undefined): string | undefined {
  const uri = parseAbsoluteUri(href)
  // An opaque URI (e.g. `about:blank`, `data:…`) has no path
  if (!uri || (uri.authority === undefined && !uri.path.startsWith('/'))) {
    return undefined
  }
  const first = uri.path.split('/').find(segment => segment !== '') ?? ''
  const colon = first.indexOf(':')
  return colon === -1 ? `/${first}` : `/${first.slice(0, colon)}:{token}`
}

/** The URL's host (e.g. `www.synapse.org`), or undefined if it isn't an absolute URL with one */
export function toDomain(href: string | undefined): string | undefined {
  const authority = parseAbsoluteUri(href)?.authority
  if (!authority) {
    return undefined
  }
  const hostAndPort = authority.slice(authority.lastIndexOf('@') + 1)
  const host = hostAndPort.startsWith('[')
    ? hostAndPort.slice(0, hostAndPort.indexOf(']') + 1)
    : hostAndPort.split(':')[0]
  return host || undefined
}

/** The URL's scheme and authority as written (e.g. `https://www.synapse.org:443`), or undefined if it has none */
export function toOrigin(href: string | undefined): string | undefined {
  const uri = parseAbsoluteUri(href)
  return uri?.authority === undefined
    ? undefined
    : `${uri.scheme}://${uri.authority}`
}

/**
 * A resource URL without its query and fragment, which can hold secrets (e.g. S3 signatures), and without any route
 * token:
 * - `https://bucket.s3.amazonaws.com/f?X-Amz-Signature=…` → `https://bucket.s3.amazonaws.com/f`
 * - `https://dev.synapse.org:443/Synapse:syn123` → `https://dev.synapse.org:443/Synapse:{token}`
 * - `https://www.synapse.org/generated/foo.js` and `inline` are unchanged
 */
export function scrubResourceUrl(url: string): string {
  const withoutQuery = url.split(/[?#]/, 1)[0]
  const template = toUrlTemplate(withoutQuery)
  return template?.endsWith(':{token}')
    ? `${toOrigin(withoutQuery) ?? ''}${template}`
    : withoutQuery
}
