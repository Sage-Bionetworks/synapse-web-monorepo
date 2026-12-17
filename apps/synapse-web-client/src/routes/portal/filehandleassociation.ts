import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  redirect,
} from 'react-router'
import {
  GET_ALLOWED_METHODS,
  getMethodNotAllowedResponse,
  withCors,
} from '../../server/cors.server'
import { getErrorPlacePath } from '../../server/errorPlace.server'
import {
  getAssociatedFileUrl,
  getFileHandleTemporaryUrl,
  parseFileHandleAssociateType,
} from '../../server/fileHandleUrls.server'
import { createServerSynapseClient } from '../../server/synapseClient.server'
import { getSessionToken } from '../../server/requestContext.server'
import { TEXT_PLAIN_CONTENT_TYPE } from '../../server/securityHeaders.server'

// The eDUC preview fetches attachments as a blob, with credentials, from portal hosts
const CORS_OPTIONS = { credentials: true }
// The presigned URLs Synapse returns are short-lived, so a redirect to one can only be reused briefly
const REDIRECT_CACHE_CONTROL = 'max-age=30'

function redirectTo(url: string): Response {
  return redirect(url, { headers: { 'Cache-Control': REDIRECT_CACHE_CONTROL } })
}

function badRequest(message: string): Response {
  return new Response(message, {
    status: 400,
    headers: { 'Content-Type': TEXT_PLAIN_CONTENT_TYPE },
  })
}

async function getFileResponse(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const fileHandleId = params.get('fileHandleId')
  const associateObjectId = params.get('associatedObjectId')
  const associatedObjectTypeParam = params.get('associatedObjectType')
  if (!fileHandleId) {
    return badRequest('fileHandleId is required')
  }
  const client = createServerSynapseClient(getSessionToken(request))
  try {
    if (!associateObjectId || !associatedObjectTypeParam) {
      // Only works for the file handle's creator
      return redirectTo(
        await getFileHandleTemporaryUrl(client, fileHandleId, request.signal),
      )
    }
    const associateObjectType = parseFileHandleAssociateType(
      associatedObjectTypeParam,
    )
    if (!associateObjectType) {
      return badRequest(
        `Unknown associatedObjectType: ${associatedObjectTypeParam}`,
      )
    }
    return redirectTo(
      await getAssociatedFileUrl(
        client,
        { fileHandleId, associateObjectId, associateObjectType },
        request.signal,
      ),
    )
  } catch (error) {
    if (error instanceof SynapseClientError) {
      return redirectTo(getErrorPlacePath(error.reason))
    }
    throw error
  }
}

/**
 * GET: a stable, access-checked URL for a file handle, authorized by the session cookie. Redirects to the file's
 * presigned URL. Without an associated object, redirects to a file handle the user created.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  if (request.method === 'OPTIONS') {
    return getMethodNotAllowedResponse(
      request,
      GET_ALLOWED_METHODS,
      CORS_OPTIONS,
    )
  }
  return withCors(await getFileResponse(request), request, CORS_OPTIONS)
}

export function action({ request }: ActionFunctionArgs) {
  return getMethodNotAllowedResponse(request, GET_ALLOWED_METHODS, CORS_OPTIONS)
}
