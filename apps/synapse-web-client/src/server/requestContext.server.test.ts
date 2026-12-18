// @vitest-environment node
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { getPublicOrigin, getSessionToken } from './requestContext.server'
import { EXPIRED_SESSION_COOKIE_VALUE } from './sessionCookie.server'
const PLAIN_HTTP = 'http:'

function requestWith(
  headers: Record<string, string>,
  url = 'https://www.synapse.org/',
) {
  return new Request(url, { headers })
}

describe('getPublicOrigin', () => {
  it("is the request URL's origin, whatever forwarded headers say", () => {
    expect(
      getPublicOrigin(
        requestWith({
          Host: 'attacker.example',
          'X-Forwarded-Host': 'attacker.example',
          'X-Forwarded-Proto': 'http',
        }),
      ),
    ).toEqual({
      host: 'www.synapse.org',
      protocol: 'https:',
      origin: 'https://www.synapse.org',
    })
  })

  it('keeps a plain HTTP request URL', () => {
    expect(
      getPublicOrigin(
        requestWith({}, `${PLAIN_HTTP}//localhost:3002/Portal/log`),
      ),
    ).toEqual({
      host: 'localhost:3002',
      protocol: 'http:',
      origin: `${PLAIN_HTTP}//localhost:3002`,
    })
  })
})

describe('getSessionToken', () => {
  it('reads and decodes the session cookie', () => {
    expect(
      getSessionToken(
        requestWith({
          Cookie: `other=x; ${ACCESS_TOKEN_COOKIE_KEY}=abc%3D%3D; last=y`,
        }),
      ),
    ).toBe('abc==')
  })

  it.each([
    ['no cookies', {}],
    ['another cookie only', { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}x=abc` }],
    [
      'a signed-out cookie',
      { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=${EXPIRED_SESSION_COOKIE_VALUE}` },
    ],
    ['an empty cookie', { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=` }],
  ])('is undefined for %s', (_, headers) => {
    expect(getSessionToken(requestWith(headers))).toBeUndefined()
  })
})
