import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { isJsonObject } from './json.server'

/** The cookie value that signs the browser out: the cookie is sent with it expired */
export const EXPIRED_SESSION_COOKIE_VALUE = 'deleted'

/** 10 days. Synapse expires the access token sooner, so the cookie never outlives it */
export const SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 10

// Every *.synapse.org app (portals, accounts, sign-in, every stack) shares the one session cookie
const SHARED_COOKIE_DOMAIN = 'synapse.org'

// Tomcat (which served GWT) sends this Expires for a cookie with Max-Age=0
const EXPIRED_COOKIE_DATE = 'Thu, 01 Jan 1970 00:00:10 GMT'

// RFC 6265 cookie-octet: no controls, whitespace, DQUOTE, comma, semicolon or backslash
const INVALID_COOKIE_VALUE_CHARACTER =
  /[^\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]/

/** A request body or token that can't become the session cookie; its message follows `Invalid session token - ` */
export class InvalidSessionTokenError extends Error {}

/**
 * The access token in a `/Portal/sessioncookie` POST body (`{ "sessionToken": "…" }`).
 * @returns undefined when the body has no token, which signs the browser out
 * @throws InvalidSessionTokenError when the body is not a JSON object or the token is not a string
 */
export function parseSessionTokenBody(body: string): string | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch (error) {
    throw new InvalidSessionTokenError((error as Error).message)
  }
  if (!isJsonObject(parsed)) {
    throw new InvalidSessionTokenError('the body must be a JSON object')
  }
  const { sessionToken } = parsed
  if (sessionToken === undefined || sessionToken === null) {
    return undefined
  }
  if (typeof sessionToken !== 'string') {
    throw new InvalidSessionTokenError('sessionToken must be a string')
  }
  return sessionToken
}

/**
 * The `Set-Cookie` value for the shared HttpOnly session cookie, attribute for attribute what GWT's
 * `InitSessionServlet` sent, because OneSage and every portal read and write the same cookie.
 * @param token the access token; undefined or empty deletes the cookie
 * @param publicOrigin host and protocol as the browser sees them
 * @throws InvalidSessionTokenError when the token has a character a cookie value can't hold
 */
export function getSessionCookieHeader(
  token: string | undefined,
  publicOrigin: { host: string; protocol: string },
): string {
  const value = token?.length ? token : EXPIRED_SESSION_COOKIE_VALUE
  const invalidCharacter = INVALID_COOKIE_VALUE_CHARACTER.exec(value)
  if (invalidCharacter) {
    throw new InvalidSessionTokenError(
      `An invalid character [${invalidCharacter[0].codePointAt(0)}] was present in the Cookie value`,
    )
  }
  const isDeleted = value === EXPIRED_SESSION_COOKIE_VALUE
  const maxAge = isDeleted ? 0 : SESSION_COOKIE_MAX_AGE_SECONDS
  const expires = isDeleted
    ? EXPIRED_COOKIE_DATE
    : new Date(Date.now() + maxAge * 1000).toUTCString()
  const attributes = [
    `${ACCESS_TOKEN_COOKIE_KEY}=${value}`,
    `Max-Age=${maxAge}`,
    `Expires=${expires}`,
  ]
  if (publicOrigin.host.toLowerCase().includes(`.${SHARED_COOKIE_DOMAIN}`)) {
    attributes.push(`Domain=${SHARED_COOKIE_DOMAIN}`)
  }
  attributes.push('Path=/')
  if (publicOrigin.protocol === 'https:') {
    attributes.push('Secure')
  }
  attributes.push('HttpOnly')
  return attributes.join('; ')
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** The token as the GET body: a token is never HTML, but a forged cookie could be (SWC-5504) */
export function escapeSessionTokenForBody(token: string): string {
  return token.replaceAll(/[&<>"']/g, character => HTML_ESCAPES[character])
}
