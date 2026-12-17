// @vitest-environment node
import {
  getCorsHeaders,
  getMethodNotAllowedResponse,
  getPreflightResponse,
  isAllowedSynapseOrigin,
  SYNAPSE_ORG_CORS_SUBDOMAINS,
  withCors,
} from './cors.server'

const ALLOWED_ORIGIN = 'https://adknowledgeportal.synapse.org'

// A copy of GWT CORSFilter.ALLOWED_SYNAPSE_SUBDOMAINS, in its order
const GWT_CORS_SUBDOMAINS = [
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

function requestFrom(
  origin: string | null,
  init: RequestInit & { headers?: Record<string, string> } = {},
) {
  return new Request('https://www.synapse.org/Portal/sessioncookie', {
    ...init,
    headers: { ...(origin && { Origin: origin }), ...init.headers },
  })
}

describe('isAllowedSynapseOrigin', () => {
  it('has exactly the subdomains of GWT CORSFilter', () => {
    expect(SYNAPSE_ORG_CORS_SUBDOMAINS).toEqual(GWT_CORS_SUBDOMAINS)
  })

  it.each(GWT_CORS_SUBDOMAINS)('allows %s.synapse.org', subdomain => {
    expect(isAllowedSynapseOrigin(`https://${subdomain}.synapse.org`)).toBe(
      true,
    )
  })

  it.each([
    ['an uppercase origin', 'https://WWW.Synapse.ORG'],
    ['an origin with a port', 'https://dev.synapse.org:8443'],
  ])('allows %s', (_, origin) => {
    expect(isAllowedSynapseOrigin(origin)).toBe(true)
  })

  it.each([
    ['no origin', null],
    ['an opaque origin', 'null'],
    ['an unlisted subdomain', 'https://evil.synapse.org'],
    ['synapse.org itself', 'https://synapse.org'],
    ['a lookalike domain', 'https://www.synapse.org.evil.com'],
    ['a suffix without the dot', 'https://wwwsynapse.org'],
    ['a deeper unlisted subdomain', 'https://evil.www.synapse.org'],
    ['a non-web scheme', 'chrome-extension://www.synapse.org'],
    ['a malformed origin', 'not a url'],
  ])('rejects %s', (_, origin) => {
    expect(isAllowedSynapseOrigin(origin)).toBe(false)
  })
})

describe('getCorsHeaders', () => {
  it('echoes an allowlisted origin with credentials', () => {
    const headers = getCorsHeaders(requestFrom(ALLOWED_ORIGIN), {
      credentials: true,
    })

    expect(headers.get('Access-Control-Allow-Origin')).toBe(ALLOWED_ORIGIN)
    expect(headers.get('Access-Control-Allow-Credentials')).toBe('true')
    expect(headers.get('Vary')).toBe('Origin')
    expect(headers.get('Access-Control-Expose-Headers')).toBe(
      'Age, X-Cache, ETag, Content-Encoding, Content-Length',
    )
  })

  it.each([
    ['an unlisted origin with credentials', 'https://evil.example', true],
    ['no origin with credentials', null, true],
    ['an allowlisted origin without credentials', ALLOWED_ORIGIN, false],
  ])(
    'allows any origin, without credentials, for %s',
    (_, origin, credentials) => {
      const headers = getCorsHeaders(requestFrom(origin), { credentials })

      expect(headers.get('Access-Control-Allow-Origin')).toBe('*')
      expect(headers.has('Access-Control-Allow-Credentials')).toBe(false)
      expect(headers.get('Access-Control-Expose-Headers')).toBe(
        'Age, X-Cache, ETag, Content-Encoding, Content-Length',
      )
    },
  )
})

describe('getPreflightResponse', () => {
  it('answers a preflight with 204 and the allowed methods and headers', () => {
    const response = getPreflightResponse(
      requestFrom(ALLOWED_ORIGIN, {
        method: 'OPTIONS',
        headers: { 'Access-Control-Request-Method': 'POST' },
      }),
      { credentials: true },
    )

    expect(response?.status).toBe(204)
    expect(response?.headers.get('Access-Control-Allow-Methods')).toBe(
      'GET, POST, PUT, DELETE',
    )
    expect(response?.headers.get('Access-Control-Allow-Headers')).toBe(
      'Content-Type',
    )
    expect(response?.headers.get('Access-Control-Max-Age')).toBe('1')
    expect(response?.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
    expect(response?.headers.get('Access-Control-Allow-Credentials')).toBe(
      'true',
    )
    expect(response?.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it.each([
    ['OPTIONS without Access-Control-Request-Method', { method: 'OPTIONS' }],
    [
      'a GET with Access-Control-Request-Method',
      { headers: { 'Access-Control-Request-Method': 'POST' } },
    ],
  ])('is null for %s', (_, init) => {
    expect(getPreflightResponse(requestFrom(ALLOWED_ORIGIN, init))).toBeNull()
  })
})

describe('withCors', () => {
  it('adds CORS and security headers, keeping the response and its Vary', async () => {
    const response = withCors(
      Response.redirect('https://example.com/file', 302),
      requestFrom(ALLOWED_ORIGIN),
      { credentials: true },
    )

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('https://example.com/file')
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
    expect(response.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains; preload',
    )

    const withVary = withCors(
      new Response('body', { headers: { Vary: 'Accept-Encoding' } }),
      requestFrom(ALLOWED_ORIGIN),
      { credentials: true },
    )
    expect(withVary.headers.get('Vary')).toBe('Accept-Encoding, Origin')
    expect(await withVary.text()).toBe('body')
  })
})

describe('getMethodNotAllowedResponse', () => {
  it('answers a preflight', () => {
    const response = getMethodNotAllowedResponse(
      requestFrom(ALLOWED_ORIGIN, {
        method: 'OPTIONS',
        headers: { 'Access-Control-Request-Method': 'POST' },
      }),
      'POST, OPTIONS',
    )

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })

  it('answers any other request with 405, the allowed methods and CORS headers', () => {
    const response = getMethodNotAllowedResponse(
      requestFrom(ALLOWED_ORIGIN),
      'GET, OPTIONS',
      { credentials: true },
    )

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('GET, OPTIONS')
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
  })
})
