import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import {
  GET_ALLOWED_METHODS,
  getMethodNotAllowedResponse,
  withCors,
} from '../../server/cors.server'
import { getFeatureFlags } from '../../server/featureFlags.server'
import { NO_CACHE_CONTROL } from '../../server/securityHeaders.server'

// Allowlisted *.synapse.org origins get their origin echoed, as on every /Portal/* response
const CORS_OPTIONS = { credentials: true }

/** GET: the portal's feature flags as a JSON object of `FeatureFlagEnum` keys → booleans */
export async function loader({ request }: LoaderFunctionArgs) {
  if (request.method === 'OPTIONS') {
    return getMethodNotAllowedResponse(
      request,
      GET_ALLOWED_METHODS,
      CORS_OPTIONS,
    )
  }
  return withCors(
    Response.json(await getFeatureFlags(), {
      headers: { 'Cache-Control': NO_CACHE_CONTROL },
    }),
    request,
    CORS_OPTIONS,
  )
}

export function action({ request }: ActionFunctionArgs) {
  return getMethodNotAllowedResponse(request, GET_ALLOWED_METHODS, CORS_OPTIONS)
}
