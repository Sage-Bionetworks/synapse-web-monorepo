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
  PREVIEW_RETRY_DELAY_MS,
  PREVIEW_UNAVAILABLE_PATH,
  resolveFileHandleServletUrl,
} from '../../server/fileHandleUrls.server'
import { createServerSynapseClient } from '../../server/synapseClient.server'
import { getSessionToken } from '../../server/requestContext.server'
import { getRequestSynapseStack } from '../../server/synapseStack.server'
import {
  setNoCacheHeaders,
  TEXT_PLAIN_CONTENT_TYPE,
} from '../../server/securityHeaders.server'

const TEXT_HEADERS = { 'Content-Type': TEXT_PLAIN_CONTENT_TYPE }

/** Resolves after `ms`, or rejects when the viewer leaves first */
function delay(ms: number, signal: AbortSignal): Promise<void> {
  const { promise, resolve, reject } = Promise.withResolvers<void>()
  const timeout = setTimeout(resolve, ms)
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timeout)
      reject(signal.reason)
    },
    { once: true },
  )
  return promise
}

async function resolveWithPreviewRetry(
  request: Request,
): Promise<string | null> {
  const params = new URL(request.url).searchParams
  const client = createServerSynapseClient(
    getRequestSynapseStack(request),
    getSessionToken(request),
  )
  try {
    return await resolveFileHandleServletUrl(client, params, request.signal)
  } catch (error) {
    const isPreview = params.get('preview')?.toLowerCase() === 'true'
    if (
      !isPreview ||
      !(error instanceof SynapseClientError && error.status === 404)
    ) {
      throw error
    }
  }
  // Synapse makes previews just after upload, so a page shown right away may ask before one exists
  await delay(PREVIEW_RETRY_DELAY_MS, request.signal)
  try {
    return await resolveFileHandleServletUrl(client, params, request.signal)
  } catch (error) {
    if (error instanceof SynapseClientError && error.status === 404) {
      return PREVIEW_UNAVAILABLE_PATH
    }
    throw error
  }
}

async function getFileResponse(request: Request): Promise<Response> {
  try {
    const url = await resolveWithPreviewRetry(request)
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
 * handle, wiki attachment, table cell, file entity or team icon), authorized by the session cookie. A preview that
 * is still missing after one retry redirects to a blank image. Never redirects to a caller-supplied URL.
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
