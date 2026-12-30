import {
  FileHandleAssociateType,
  instanceOfFileHandleAssociateType,
  type SynapseClient,
} from '@sage-bionetworks/synapse-client'
import { redirect } from 'react-router'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { getSynapseFileDownloadOrigin } from 'vite-config/contentSecurityPolicy'

const INLINE_CONTENT_TYPES: Record<string, true> = {
  'application/pdf': true,
  'image/png': true,
  'image/jpeg': true,
  'image/gif': true,
  'image/webp': true,
}

/**
 * Whether a file of this type can be shown inline from our own origin: PDFs and raster images can't run script.
 * HTML, SVG, XML and every other type must download, so an uploaded file can't script the site.
 */
export function isSafeToDisplayInline(contentType: string | null): boolean {
  const mediaType = contentType?.split(';')[0].trim().toLowerCase()
  return (
    mediaType !== undefined && Object.hasOwn(INLINE_CONTENT_TYPES, mediaType)
  )
}

/** A presigned URL is returned as text when `redirect=false`; anything else means Synapse didn't give one */
function asUrl(value: unknown): string {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    throw new Error('Synapse did not return a file URL')
  }
  return value
}

/** The presigned URL of a file handle the user owns */
export async function getFileHandleTemporaryUrl(
  client: SynapseClient,
  fileHandleId: string,
  signal?: AbortSignal,
): Promise<string> {
  return asUrl(
    await client.fileServicesClient.getFileV1FileHandleHandleIdUrl(
      { handleId: fileHandleId, redirect: false },
      { signal },
    ),
  )
}

/** The presigned URL of a file handle, authorized through the object it is attached to */
export async function getAssociatedFileUrl(
  client: SynapseClient,
  association: {
    fileHandleId: string
    associateObjectId: string
    associateObjectType: FileHandleAssociateType
  },
  signal?: AbortSignal,
): Promise<string> {
  return asUrl(
    await client.fileServicesClient.getFileV1FileId(
      {
        id: association.fileHandleId,
        fileAssociateId: association.associateObjectId,
        fileAssociateType: association.associateObjectType,
        redirect: false,
      },
      { signal },
    ),
  )
}

export function parseFileHandleAssociateType(
  value: string | null,
): FileHandleAssociateType | undefined {
  return value !== null && instanceOfFileHandleAssociateType(value)
    ? (value as FileHandleAssociateType)
    : undefined
}

/** The `/Portal/filehandle` parameters can't name a file */
export class FileUrlRequestError extends Error {}

function parseInteger(name: string, value: string | null): number | undefined {
  if (value === null) {
    return undefined
  }
  if (!/^\d+$/.test(value)) {
    throw new FileUrlRequestError(`${name} must be a number: ${value}`)
  }
  return Number(value)
}

async function getFileEntityUrl(
  client: SynapseClient,
  params: URLSearchParams,
  preview: boolean,
  signal?: AbortSignal,
): Promise<string> {
  const id = params.get('entityId')!
  const versionNumber = parseInteger('version', params.get('version'))
  const entities = client.entityServicesClient
  if (preview) {
    return asUrl(
      versionNumber === undefined
        ? await entities.getRepoV1EntityIdFilepreview(
            { id, redirect: false },
            { signal },
          )
        : await entities.getRepoV1EntityIdVersionVersionNumberFilepreview(
            { id, versionNumber, redirect: false },
            { signal },
          ),
    )
  }
  // The spec has no entity file URL operation, so ask for the entity's file handle through the entity
  const entity =
    versionNumber === undefined
      ? await entities.getRepoV1EntityId({ id }, { signal })
      : await entities.getRepoV1EntityIdVersionVersionNumber(
          { id, versionNumber },
          { signal },
        )
  if (!('dataFileHandleId' in entity) || !entity.dataFileHandleId) {
    throw new FileUrlRequestError(`${id} is not a file`)
  }
  return getAssociatedFileUrl(
    client,
    {
      fileHandleId: entity.dataFileHandleId,
      associateObjectId: id,
      associateObjectType: FileHandleAssociateType.FileEntity,
    },
    signal,
  )
}

/**
 * The presigned URL a `/Portal/filehandle` link names, in GWT's order: a raw file handle, a file entity, then a team
 * icon. `preview=true` asks for the preview of a file entity. Null when the parameters name no file.
 *
 * @throws FileUrlRequestError when the parameters are incomplete or malformed
 * @throws SynapseClientError when Synapse refuses
 */
export async function resolveFileHandleServletUrl(
  client: SynapseClient,
  params: URLSearchParams,
  signal?: AbortSignal,
): Promise<string | null> {
  const preview = params.get('preview')?.toLowerCase() === 'true'
  const rawFileHandleId = params.get('rawFileHandleId')
  if (rawFileHandleId !== null) {
    return getFileHandleTemporaryUrl(client, rawFileHandleId, signal)
  }
  if (params.get('entityId') !== null) {
    return getFileEntityUrl(client, params, preview, signal)
  }
  const teamId = params.get('teamId')
  if (teamId !== null) {
    return asUrl(
      await client.teamServicesClient.getRepoV1TeamIdIcon(
        { id: teamId, redirect: false },
        { signal },
      ),
    )
  }
  return null
}

// Hosts of the presigned URLs file stores hand out: S3 endpoints (Synapse's buckets and custom S3 storage locations:
// path-style, virtual-hosted, regional, dualstack, accelerate and access points) and Google Cloud Storage. Other
// amazonaws.com names (load balancers, API gateways, VPC endpoints) and any other URL, e.g. an external file
// handle's, could name a host inside the VPC
const FILE_STORE_HOST =
  /(^|\.)s3([.-]([a-z]{2}(-gov)?-[a-z]+-\d|accelerate|accesspoint|dualstack))*\.amazonaws\.com$|^storage\.googleapis\.com$/

/**
 * Whether the server may fetch the URL: an https URL on a file store host, or on the CloudFront host the stack signs
 * its own buckets' downloads on
 */
function isFileStoreUrl(url: string): boolean {
  if (!URL.canParse(url)) {
    return false
  }
  const { protocol, hostname, origin } = new URL(url)
  return (
    protocol === 'https:' &&
    (FILE_STORE_HOST.test(hostname) ||
      origin ===
        getSynapseFileDownloadOrigin(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        ))
  )
}

/**
 * Streams a file from its presigned file store URL without buffering it. The disposition follows the inline
 * allowlist and `nosniff` keeps the browser to the stated type, so a file served from our origin can't run script.
 * A URL that isn't a file store's is never fetched by the server: the browser is redirected to it. 502 when the file
 * store refuses or answers with a redirect, which is not followed.
 */
export async function streamFile(
  url: string,
  cacheControl: string,
  signal?: AbortSignal,
): Promise<Response> {
  if (!isFileStoreUrl(url)) {
    return redirect(url)
  }
  let upstream: Response
  try {
    upstream = await fetch(url, { signal, redirect: 'error' })
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }
    return new Response(null, { status: 502 })
  }
  if (!upstream.ok || !upstream.body) {
    // Release the connection; the error body is never read
    void upstream.body?.cancel()
    return new Response(null, { status: 502 })
  }
  const contentType = upstream.headers.get('Content-Type')
  // No Content-Length: fetch decodes a Content-Encoding, so the upstream length may not match the bytes sent
  const headers = new Headers({
    'Cache-Control': cacheControl,
    'Content-Disposition': isSafeToDisplayInline(contentType)
      ? 'inline'
      : 'attachment',
    'X-Content-Type-Options': 'nosniff',
  })
  if (contentType) {
    headers.set('Content-Type', contentType)
  }
  return new Response(upstream.body, { status: 200, headers })
}
