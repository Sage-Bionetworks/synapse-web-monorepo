import {
  FileHandleAssociateType,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  redirect,
} from 'react-router'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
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
  streamFile,
} from '../../server/fileHandleUrls.server'
import { createServerSynapseClient } from '../../server/synapseClient.server'
import { getSessionToken } from '../../server/requestContext.server'
import { SYNAPSE_STACK } from '../../synapseStack'
import { TEXT_PLAIN_CONTENT_TYPE } from '../../server/securityHeaders.server'

// The eDUC preview fetches attachments as a blob, with credentials, from portal hosts
const CORS_OPTIONS = { credentials: true }
// The presigned URLs Synapse returns are short-lived, so a redirect to one can only be reused briefly
const REDIRECT_CACHE_CONTROL = 'max-age=30'
// Profile pictures and team icons are fetched on every page that shows a user or team; a file handle never changes
const IMAGE_CACHE_CONTROL = 'max-age=31536000'
// Data access request attachments may identify people
const PRIVATE_CACHE_CONTROL = 'no-store'

function getCacheControlForStreamedFile(
  type: FileHandleAssociateType,
): string | undefined {
  switch (type) {
    case FileHandleAssociateType.UserProfileAttachment:
    case FileHandleAssociateType.TeamAttachment:
      return IMAGE_CACHE_CONTROL
    case FileHandleAssociateType.DataAccessRequestAttachment:
      // Same-origin, so an iframe preview isn't blocked by CORS on the S3 hop (SWC-7960)
      return PRIVATE_CACHE_CONTROL
    default:
      return undefined
  }
}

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
  const client = createServerSynapseClient(
    SYNAPSE_STACK,
    getSessionToken(request),
  )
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
    const url = await getAssociatedFileUrl(
      client,
      { fileHandleId, associateObjectId, associateObjectType },
      request.signal,
    )
    const cacheControl = getCacheControlForStreamedFile(associateObjectType)
    return cacheControl
      ? await streamFile(
          url,
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          cacheControl,
          request.signal,
        )
      : redirectTo(url)
  } catch (error) {
    if (error instanceof SynapseClientError) {
      return redirectTo(getErrorPlacePath(error.reason))
    }
    throw error
  }
}

/**
 * GET: a stable, access-checked URL for a file handle, authorized by the session cookie. Redirects to the file's
 * presigned URL, or streams it for profile pictures, team icons and data access request attachments. Without an
 * associated object, redirects to a file handle the user created.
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
