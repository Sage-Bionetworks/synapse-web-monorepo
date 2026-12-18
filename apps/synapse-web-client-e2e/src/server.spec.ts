import { type APIResponse, expect, test } from '@playwright/test'
import { APP_ORIGIN, ONE_SAGE_ORIGIN } from './helpers/origins'

// The server's own contracts (synapse-web-client's README, "Server endpoints"). None of them call Synapse, so they
// hold whether or not the dev stack is reachable.

// isbot (entry.server) treats this user agent as a crawler, which gets the whole page at once
const CRAWLER_USER_AGENT = 'Mozilla/5.0 (compatible; Googlebot/2.1)'

function expectRedirect(response: APIResponse) {
  expect(response.status()).toBe(302)
  return response.headers()['location']
}

test.describe('Server', () => {
  test('answers the health check', async ({ request }) => {
    const response = await request.get('/healthz')

    expect(response.status()).toBe(200)
    expect(await response.text()).toBe('ok')
    expect(response.headers()['cache-control']).toBe('no-store')
  })

  test('keeps crawlers off hosts other than www.synapse.org', async ({
    request,
  }) => {
    const response = await request.get('/robots.txt')

    expect(response.status()).toBe(200)
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n')
  })

  test('serves no feature flags without the AppConfig stack', async ({
    request,
  }) => {
    const response = await request.get('/Portal/featureflags')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(await response.json()).toEqual({})
  })

  test('answers a path with doubled slashes as its single-slash path', async ({
    request,
  }) => {
    const sessionCookiePath = '/Portal/sessioncookie?validate=true'
    // Without a session cookie, the servlet answers that there is no token
    const expected = await request.get(sessionCookiePath, { maxRedirects: 0 })
    expect(expected.status()).toBe(401)

    // Absolute: a path starting with `//` would resolve against the base URL to another host
    const response = await request.get(`${APP_ORIGIN}/${sessionCookiePath}`, {
      maxRedirects: 0,
    })

    expect(response.status()).toBe(expected.status())
    expect(response.headers()['content-type']).toBe(
      expected.headers()['content-type'],
    )
    expect(await response.text()).toBe(await expected.text())
  })

  test('redirects the GWT entry page to the root', async ({ request }) => {
    const response = await request.get('/Portal.html', { maxRedirects: 0 })

    expect(expectRedirect(response)).toBe('/')
  })

  test('sends /register to OneSage registration', async ({ request }) => {
    const aliasResponse = await request.get('/register', { maxRedirects: 0 })
    const registerAccountPath = expectRedirect(aliasResponse)
    expect(registerAccountPath).toBe('/RegisterAccount:0')

    // Not followed further: OneSage isn't running for the server project
    const registerAccountResponse = await request.get(registerAccountPath, {
      maxRedirects: 0,
    })
    const oneSageUrl = new URL(expectRedirect(registerAccountResponse))
    expect(oneSageUrl.origin).toBe(ONE_SAGE_ORIGIN)
    expect(oneSageUrl.pathname).toBe('/register1')
    expect(oneSageUrl.searchParams.get('appId')).toBe('localhost')
  })

  test('renders one title for crawlers', async ({ request }) => {
    const response = await request.get('/Home:0', {
      headers: { 'User-Agent': CRAWLER_USER_AGENT },
    })

    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html.match(/<title>/g)).toHaveLength(1)
  })

  test('serves the home page at the root', async ({ request }) => {
    // A crawler gets the page's summary; the home page's links to the data catalog set it apart from a not-found page
    const response = await request.get('/', {
      headers: { 'User-Agent': CRAWLER_USER_AGENT },
    })

    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<h1[^>]*>Synapse \| Sage Bionetworks<\/h1>/)
    expect(html).toMatch(
      /<a [^>]*href="\/DataCatalog:0"[^>]*>Data Catalog<\/a>/,
    )
  })

  test("serves the page's scripts Brotli-compressed to clients that accept it", async ({
    request,
  }) => {
    const html = await (await request.get('/')).text()
    const scriptPath = /"(\/assets\/[^"]+\.js)"/.exec(html)?.[1]
    expect(scriptPath).toBeDefined()

    const response = await request.get(scriptPath!, {
      headers: { 'Accept-Encoding': 'br' },
    })

    expect(response.status()).toBe(200)
    expect(response.headers()['content-encoding']).toBe('br')
    expect(response.headers()['vary']).toContain('Accept-Encoding')
  })

  test("sends a Content Security Policy that allows the page's scripts by nonce", async ({
    request,
  }) => {
    const response = await request.get('/')

    expect(response.status()).toBe(200)
    const policy = response.headers()['content-security-policy']
    expect(policy).toBeDefined()
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1]
    expect(nonce).toBeDefined()
    // The webServer starts the app with its own origin as its portal endpoint, so the page may call the app's /Portal/*
    const connectSources = policy
      .split(';')
      .map(directive => directive.trim().split(' '))
      .find(([name]) => name === 'connect-src')
    expect(connectSources).toContain(APP_ORIGIN)
    expect(policy).toContain(`report-uri ${APP_ORIGIN}/Portal/csp-report`)
    expect(await response.text()).toContain(`nonce="${nonce}"`)
  })
})
