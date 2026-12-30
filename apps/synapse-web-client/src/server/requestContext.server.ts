import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { EXPIRED_SESSION_COOKIE_VALUE } from './sessionCookie.server'

/**
 * Public host/scheme as the viewer sees them: the request URL, which the Express adapter builds from `Host` and,
 * through trusted proxies only, `X-Forwarded-Proto`
 */
export function getPublicOrigin(request: Request): {
  host: string
  protocol: 'https:' | 'http:'
  origin: string
} {
  const { host, protocol, origin } = new URL(request.url)
  return { host, protocol: protocol === 'http:' ? 'http:' : 'https:', origin }
}

/** Session token from the `ACCESS_TOKEN_COOKIE_KEY` cookie (SRC SynapseConstants), URL-decoded; undefined when absent or expired */
export function getSessionToken(request: Request): string | undefined {
  const prefix = `${ACCESS_TOKEN_COOKIE_KEY}=`
  const cookie = (request.headers.get('Cookie') ?? '')
    .split(';')
    .map(pair => pair.trim())
    .find(pair => pair.startsWith(prefix))
  const rawValue = cookie?.slice(prefix.length)
  if (!rawValue) {
    return undefined
  }
  let token: string
  try {
    token = decodeURIComponent(rawValue)
  } catch {
    token = rawValue
  }
  return token === EXPIRED_SESSION_COOKIE_VALUE ? undefined : token
}
