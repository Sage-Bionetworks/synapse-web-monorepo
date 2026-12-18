import { setSecurityHeaders } from './securityHeaders.server'

type CorsOptions = {
  /** Lets allowlisted `*.synapse.org` origins send cookies and read the response */
  credentials?: boolean
}

/**
 * The `*.synapse.org` subdomains that share sign-in state with this app. Hand-maintained: a new site that should
 * stay signed in across `*.synapse.org` must be added here. Records are in Synapse-Stack-Builder's DNS templates.
 */
export const SYNAPSE_ORG_CORS_SUBDOMAINS: readonly string[] = [
  'www',
  'staging',
  'tst',
  'dev',
  'signin',
  'staging-signin',
  'dev-signin',
  'accounts.sagebionetworks',
  'staging.accounts.sagebionetworks',
  'accounts',
  'staging.accounts',
  'dev.accounts',
  // Data portals
  'adknowledgeportal',
  'staging.adknowledgeportal',
  'alzdrugtool',
  'staging.alzdrugtool',
  'arkportal',
  'staging.arkportal',
  'bsmn',
  'staging.bsmn',
  'cancercomplexity',
  'staging.cancercomplexity',
  'www.cancercomplexity',
  'challenges',
  'staging.challenges',
  'covidrecoverycorpsresearcher',
  'staging.covidrecoverycorpsresearcher',
  'csbc-pson',
  'dhealth',
  'staging.dhealth',
  'eliteportal',
  'staging.eliteportal',
  'htan',
  'staging.htan',
  'nf',
  'staging.nf',
  'namhub',
  'staging.namhub',
  'psychencode',
  'staging.psychencode',
  'shiny',
  'shinypro',
  'stopadportal',
  'staging.stopadportal',
  'genie',
  'staging.genie',
  'b2ai.standards',
  'staging.b2ai.standards',
  'ampals',
  'staging.ampals',
  'classicportal',
  'staging.classicportal',
  'arcusbio',
  'staging.arcusbio',
  'twintecc',
  'staging.twintecc',
]

const SYNAPSE_ORG_SUFFIX = '.synapse.org'
const ALLOWED_SUBDOMAINS = new Set(SYNAPSE_ORG_CORS_SUBDOMAINS)
// Cache and validation headers that client-side diagnostics (e.g. CDN chunk-load forensics) read from cross-origin
// responses; browsers hide them from cross-origin scripts otherwise
const EXPOSED_HEADERS = 'Age, X-Cache, ETag, Content-Encoding, Content-Length'

/** Whether the `Origin` is `<subdomain>.synapse.org` (any port) for a subdomain in SYNAPSE_ORG_CORS_SUBDOMAINS */
export function isAllowedSynapseOrigin(
  origin: string | null,
): origin is string {
  if (!origin || !URL.canParse(origin)) {
    return false
  }
  const url = new URL(origin)
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return false
  }
  const host = url.hostname
  return (
    host.endsWith(SYNAPSE_ORG_SUFFIX) &&
    ALLOWED_SUBDOMAINS.has(host.slice(0, -SYNAPSE_ORG_SUFFIX.length))
  )
}

/**
 * CORS headers for a response to the request. With `credentials`, an allowlisted origin is echoed with
 * `Access-Control-Allow-Credentials: true` and `Vary: Origin`; every other origin (and every origin without
 * `credentials`) gets `*`. Always exposes the cache headers.
 */
export function getCorsHeaders(
  request: Request,
  options: CorsOptions = {},
): Headers {
  const headers = new Headers()
  const origin = request.headers.get('Origin')
  if (options.credentials) {
    // The response depends on the Origin, so shared caches must key on it
    headers.set('Vary', 'Origin')
  }
  if (options.credentials && isAllowedSynapseOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Credentials', 'true')
  } else {
    headers.set('Access-Control-Allow-Origin', '*')
  }
  headers.set('Access-Control-Expose-Headers', EXPOSED_HEADERS)
  return headers
}

/**
 * The answer to a CORS preflight (`OPTIONS` with `Access-Control-Request-Method`): 204 with the allowed methods and
 * headers and the CORS headers. Null for any other request. React Router calls a route's `loader`, not its `action`,
 * for `OPTIONS`, so call this from the `loader`.
 */
export function getPreflightResponse(
  request: Request,
  options: CorsOptions = {},
): Response | null {
  if (
    request.method !== 'OPTIONS' ||
    !request.headers.has('Access-Control-Request-Method')
  ) {
    return null
  }
  const headers = getCorsHeaders(request, options)
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE')
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  headers.set('Access-Control-Max-Age', '1')
  setSecurityHeaders(headers)
  return new Response(null, { status: 204, headers })
}

/**
 * A copy of the response with the CORS and security headers added. Copies rather than mutates, since some responses
 * (e.g. `Response.redirect`) have immutable headers.
 */
export function withCors(
  response: Response,
  request: Request,
  options: CorsOptions = {},
): Response {
  const headers = new Headers(response.headers)
  for (const [name, value] of getCorsHeaders(request, options)) {
    // Keeps the response's own Vary (e.g. Accept-Encoding)
    if (name === 'vary') {
      headers.append(name, value)
    } else {
      headers.set(name, value)
    }
  }
  setSecurityHeaders(headers)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/** `Allow` of a route that only answers GET (and preflights) */
export const GET_ALLOWED_METHODS = 'GET, OPTIONS'

/**
 * The answer to a request the route doesn't handle: the CORS preflight answer for a preflight, else 405 with `Allow`
 * and the CORS and security headers.
 * @param allow the methods the route handles, e.g. `GET, OPTIONS`
 */
export function getMethodNotAllowedResponse(
  request: Request,
  allow: string,
  options: CorsOptions = {},
): Response {
  return (
    getPreflightResponse(request, options) ??
    withCors(
      new Response(null, { status: 405, headers: { Allow: allow } }),
      request,
      options,
    )
  )
}
