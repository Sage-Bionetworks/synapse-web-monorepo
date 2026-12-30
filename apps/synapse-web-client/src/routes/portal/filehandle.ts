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
  FileUrlRequestError,
  resolveFileHandleServletUrl,
} from '../../server/fileHandleUrls.server'
import { createServerSynapseClient } from '../../server/synapseClient.server'
import { getSessionToken } from '../../server/requestContext.server'
import {
  setNoCacheHeaders,
  TEXT_PLAIN_CONTENT_TYPE,
} from '../../server/securityHeaders.server'

const TEXT_HEADERS = { 'Content-Type': TEXT_PLAIN_CONTENT_TYPE }

async function getFileResponse(request: Request): Promise<Response> {
  try {
    const url = await resolveFileHandleServletUrl(
      createServerSynapseClient(getSessionToken(request)),
      new URL(request.url).searchParams,
      request.signal,
    )
    return url
      ? redirect(url)
      : new Response('No file named', { status: 404, headers: TEXT_HEADERS })
  } catch (error) {
    if (error instanceof FileUrlRequestError) {
      return new Response(error.message, { status: 400, headers: TEXT_HEADERS })
    }
    if (error instanceof SynapseClientError) {
      return redirect(getErrorPlacePath(error.reason))
    }
    throw error
  }
}

/**
 * GET: redirects to the presigned URL of the file a SynapseWebClient `/Portal/filehandle` link names (a raw file
 * handle, file entity or team icon), authorized by the session cookie. Never redirects to a caller-supplied URL.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  if (request.method === 'OPTIONS') {
    return getMethodNotAllowedResponse(request, GET_ALLOWED_METHODS)
  }
  const response = withCors(await getFileResponse(request), request)
  // Presigned URLs expire, so neither the browser nor a CDN may keep the redirect
  setNoCacheHeaders(response.headers)
  return response
}

export function action({ request }: ActionFunctionArgs) {
  return getMethodNotAllowedResponse(request, GET_ALLOWED_METHODS)
}
