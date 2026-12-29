// @vitest-environment node
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { NO_CACHE_CONTROL } from '../../server/securityHeaders.server'
import { SESSION_COOKIE_MAX_AGE_SECONDS } from '../../server/sessionCookie.server'
import { action, loader } from './sessioncookie'

const PUBLIC_ORIGIN = 'https://www.synapse.org'
const SESSION_COOKIE_PATH = '/Portal/sessioncookie'
const SESSION_COOKIE_URL = `${PUBLIC_ORIGIN}${SESSION_COOKIE_PATH}`
const ALLOWED_ORIGIN = 'https://adknowledgeportal.synapse.org'
// An app host that isn't on the CORS allowlist, e.g. a custom domain
const UNLISTED_APP_HOST = 'www.mysynapseportal.com'
const PLAIN_HTTP = 'http:'
const NOW = Date.UTC(2026, 11, 16, 12, 0, 0)

function routeArgs(request: Request) {
  return { request, params: {}, context: {} } as unknown as LoaderFunctionArgs &
    ActionFunctionArgs
}

/** A POST as the app at `publicOrigin` gets it: Express puts the viewer's host and scheme in the request URL */
function post(
  body: string,
  headers: Record<string, string> = {},
  publicOrigin = PUBLIC_ORIGIN,
) {
  return action(
    routeArgs(
      new Request(`${publicOrigin}${SESSION_COOKIE_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body,
      }),
    ),
  )
}

function get(headers: Record<string, string> = {}) {
  return loader(routeArgs(new Request(SESSION_COOKIE_URL, { headers })))
}

describe('/Portal/sessioncookie', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('POST', () => {
    it('sets the shared HttpOnly session cookie for the token', async () => {
      const response = await post(JSON.stringify({ sessionToken: 'abc-123' }))

      expect(response.status).toBe(200)
      expect(response.headers.get('Set-Cookie')).toBe(
        `${ACCESS_TOKEN_COOKIE_KEY}=abc-123; Max-Age=864000; Expires=${new Date(
          NOW + SESSION_COOKIE_MAX_AGE_SECONDS * 1000,
        ).toUTCString()}; Domain=synapse.org; Path=/; Secure; HttpOnly`,
      )
      expect(response.headers.get('Content-Type')).toBe('application/json')
      expect(await response.text()).toBe('{}')
    })

    it('deletes the cookie, without Secure or Domain, on plain http off synapse.org', async () => {
      const response = await post(
        '{}',
        {},
        `${PLAIN_HTTP}//${UNLISTED_APP_HOST}`,
      )

      expect(response.status).toBe(200)
      expect(response.headers.get('Set-Cookie')).toBe(
        `${ACCESS_TOKEN_COOKIE_KEY}=deleted; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:10 GMT; Path=/; HttpOnly`,
      )
    })

    it.each([JSON.stringify({ sessionToken: '' }), '{"sessionToken":null}'])(
      'deletes the cookie for an empty token: %s',
      async body => {
        const response = await post(body)

        expect(response.headers.get('Set-Cookie')).toBe(
          `${ACCESS_TOKEN_COOKIE_KEY}=deleted; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:10 GMT; Domain=synapse.org; Path=/; Secure; HttpOnly`,
        )
      },
    )

    it.each([
      ['staging.synapse.org', true],
      ['DEV.Synapse.org', true],
      ['adknowledgeportal.synapse.org:8443', true],
      ['synapse.org', false],
      ['localhost:3002', false],
    ])(
      'shares the cookie with every *.synapse.org app when the public host is %s: %s',
      async (host, shared) => {
        const response = await post(
          JSON.stringify({ sessionToken: 'abc-123' }),
          {},
          `https://${host}`,
        )

        expect(response.headers.get('Set-Cookie')?.includes('Domain=')).toBe(
          shared,
        )
      },
    )

    it.each([
      ['not JSON', 'not json'],
      ['a JSON array', '["abc-123"]'],
      ['a token that is not a string', '{"sessionToken":123}'],
      [
        'a token that would add cookie attributes',
        JSON.stringify({ sessionToken: 'abc; Domain=example.com' }),
      ],
    ])('answers 401 without a cookie for %s', async (_, body) => {
      const response = await post(body)

      expect(response.status).toBe(401)
      expect(response.headers.get('Set-Cookie')).toBeNull()
      expect(response.headers.get('Content-Type')).toBe(
        'text/plain; charset=utf-8',
      )
      expect(await response.text()).toMatch(/^Invalid session token - .+/)
    })

    it('rejects a body too large to hold a token', async () => {
      const response = await post(
        JSON.stringify({ sessionToken: 'a'.repeat(20_000) }),
      )

      expect(response.status).toBe(413)
      expect(response.headers.get('Set-Cookie')).toBeNull()
    })

    it('answers other methods with 405', async () => {
      const response = await action(
        routeArgs(
          new Request(SESSION_COOKIE_URL, { method: 'PUT', body: '{}' }),
        ),
      )

      expect(response.status).toBe(405)
      expect(response.headers.get('Allow')).toBe('GET, POST, OPTIONS')
      expect(response.headers.get('Set-Cookie')).toBeNull()
    })

    it.each(['https://evil.example', 'https://evil.synapse.org', 'null'])(
      'rejects a post from the untrusted origin %s with 403 and no cookie',
      async origin => {
        const response = await post(
          JSON.stringify({ sessionToken: 'attacker-token' }),
          { Origin: origin },
        )

        expect(response.status).toBe(403)
        expect(response.headers.get('Set-Cookie')).toBeNull()
      },
    )

    it("accepts a post from the app's own origin when it isn't allowlisted", async () => {
      const appOrigin = `https://${UNLISTED_APP_HOST}`

      const response = await post(
        JSON.stringify({ sessionToken: 'abc-123' }),
        { Origin: appOrigin },
        appOrigin,
      )

      expect(response.status).toBe(200)
      expect(response.headers.get('Set-Cookie')).toContain('abc-123')
    })
  })

  describe('GET', () => {
    it('returns the cookie token as uncacheable text', async () => {
      const response = get({
        Cookie: `other=1; ${ACCESS_TOKEN_COOKIE_KEY}=abc123-fake`,
      })

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('abc123-fake')
      expect(response.headers.get('Content-Type')).toBe(
        'text/plain; charset=utf-8',
      )
      expect(response.headers.get('Cache-Control')).toBe(NO_CACHE_CONTROL)
      expect(response.headers.get('Pragma')).toBe('no-cache')
      expect(response.headers.get('Expires')).toBe(
        'Thu, 01 Jan 1970 00:00:00 GMT',
      )
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    })

    it('escapes HTML in a forged cookie value', async () => {
      const response = get({
        Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=${encodeURIComponent(
          `<img src=x onerror="alert('&')">`,
        )}`,
      })

      expect(await response.text()).toBe(
        '&lt;img src=x onerror=&quot;alert(&#39;&amp;&#39;)&quot;&gt;',
      )
    })

    it.each([
      ['no cookie', {}],
      ['a deleted cookie', { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=deleted` }],
    ])('answers 401 for %s', async (_, headers) => {
      const response = get(headers)

      expect(response.status).toBe(401)
      expect(await response.text()).toBe('token unavailable')
      expect(response.headers.get('Cache-Control')).toBe(NO_CACHE_CONTROL)
      expect(response.headers.get('Expires')).toBe(
        'Thu, 01 Jan 1970 00:00:00 GMT',
      )
    })
  })

  describe('CORS', () => {
    it.each([
      ['GET', () => get({ Origin: ALLOWED_ORIGIN })],
      [
        'POST',
        () =>
          post(JSON.stringify({ sessionToken: 'abc-123' }), {
            Origin: ALLOWED_ORIGIN,
          }),
      ],
    ])('lets an allowlisted origin %s with credentials', async (_, send) => {
      const response = await send()

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        ALLOWED_ORIGIN,
      )
      expect(response.headers.get('Access-Control-Allow-Credentials')).toBe(
        'true',
      )
      expect(response.headers.get('Vary')).toBe('Origin')
    })

    it('lets an allowlisted portal set the shared cookie', async () => {
      const response = await post(JSON.stringify({ sessionToken: 'abc-123' }), {
        Origin: ALLOWED_ORIGIN,
      })

      expect(response.status).toBe(200)
      expect(response.headers.get('Set-Cookie')).toContain('abc-123')
    })

    it('gives any other origin `*` without credentials', () => {
      const response = get({ Origin: 'https://example.com' })

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
      expect(
        response.headers.get('Access-Control-Allow-Credentials'),
      ).toBeNull()
    })

    it('answers a preflight from an allowlisted origin', () => {
      const response = loader(
        routeArgs(
          new Request(SESSION_COOKIE_URL, {
            method: 'OPTIONS',
            headers: {
              Origin: ALLOWED_ORIGIN,
              'Access-Control-Request-Method': 'POST',
            },
          }),
        ),
      )

      expect(response.status).toBe(204)
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        ALLOWED_ORIGIN,
      )
      expect(response.headers.get('Access-Control-Allow-Credentials')).toBe(
        'true',
      )
      expect(response.headers.get('Access-Control-Allow-Methods')).toBe(
        'GET, POST, PUT, DELETE',
      )
    })
  })
})
