import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import {
  getMethodNotAllowedResponse,
  isAllowedSynapseOrigin,
  withCors,
} from '../../server/cors.server'
import {
  readBodyWithLimit,
  RequestBodyError,
} from '../../server/readBodyWithLimit.server'
import {
  getPublicOrigin,
  getSessionToken,
} from '../../server/requestContext.server'
import {
  setNoCacheHeaders,
  TEXT_PLAIN_CONTENT_TYPE,
} from '../../server/securityHeaders.server'
import {
  escapeSessionTokenForBody,
  getSessionCookieHeader,
  InvalidSessionTokenError,
  parseSessionTokenBody,
} from '../../server/sessionCookie.server'

// Portals, accounts and sign-in read and write the session cookie cross-origin with credentials
const CORS_OPTIONS = { credentials: true }
// A JSON body holding one access token
const MAX_BODY_BYTES = 16 * 1024
const ALLOWED_METHODS = 'GET, POST, OPTIONS'

function textResponse(
  request: Request,
  body: string,
  status: number,
): Response {
  return withCors(
    new Response(body, {
      status,
      headers: { 'Content-Type': TEXT_PLAIN_CONTENT_TYPE },
    }),
    request,
    CORS_OPTIONS,
  )
}

/**
 * Whether a browser may set the cookie from the request's origin: an allowlisted `*.synapse.org` site, this app, or
 * a request without an Origin (not sent by a browser's cross-site POST). CORS only hides the response, so without
 * this any site could sign a visitor in or out with a form post.
 */
function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin')
  return (
    origin === null ||
    isAllowedSynapseOrigin(origin) ||
    origin === getPublicOrigin(request).origin
  )
}

/** GET: the HttpOnly session cookie's access token as text, so a `*.synapse.org` page can call Synapse with it */
export function loader({ request }: LoaderFunctionArgs) {
  if (request.method === 'OPTIONS') {
    return getMethodNotAllowedResponse(request, ALLOWED_METHODS, CORS_OPTIONS)
  }
  const token = getSessionToken(request)
  const response = token
    ? textResponse(request, escapeSessionTokenForBody(token), 200)
    : textResponse(request, 'token unavailable', 401)
  setNoCacheHeaders(response.headers)
  return response
}

/**
 * POST `{ "sessionToken": "…" }`: sets the session cookie, or deletes it when the token is empty or missing. 403 for
 * an Origin that is neither an allowlisted `*.synapse.org` site nor this app.
 */
export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== 'POST') {
    return getMethodNotAllowedResponse(request, ALLOWED_METHODS, CORS_OPTIONS)
  }
  if (!isTrustedOrigin(request)) {
    return textResponse(request, 'Origin not allowed', 403)
  }
  let cookie: string
  try {
    const token = parseSessionTokenBody(
      await readBodyWithLimit(request, MAX_BODY_BYTES),
    )
    cookie = getSessionCookieHeader(token, getPublicOrigin(request))
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return textResponse(request, error.message, error.status)
    }
    if (error instanceof InvalidSessionTokenError) {
      return textResponse(
        request,
        `Invalid session token - ${error.message}`,
        401,
      )
    }
    throw error
  }
  return withCors(
    Response.json({}, { headers: { 'Set-Cookie': cookie } }),
    request,
    CORS_OPTIONS,
  )
}
