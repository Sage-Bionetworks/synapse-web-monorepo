import { expect, request } from '@playwright/test'
import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import type { Entity } from '@sage-bionetworks/synapse-client/generated/models/Entity'
import type { MultipartUploadRequest } from '@sage-bionetworks/synapse-client/generated/models/MultipartUploadRequest'
import { createHash, randomUUID } from 'node:crypto'
import { createSynapseClient } from './synapseApi'

export type Project = {
  name: string
  id: string
}

export type FileType = 'text/txt' | 'text/csv' | 'application/json'

export type FileUploadComplete = {
  fileHandleId: string
  fileName: string
}

// Synapse's default S3 storage (synapse-react-client's SYNAPSE_STORAGE_LOCATION_ID)
const SYNAPSE_STORAGE_LOCATION_ID = 1
// S3's minimum part size and maximum part count, as synapse-react-client's uploadFile uses them
const MIN_PART_SIZE_BYTES = 5 * 1024 * 1024
const MAX_NUMBER_OF_PARTS = 10_000
// Each part is binary, whatever the file's type
const PART_CONTENT_TYPE = 'application/octet-stream'

/** A name unique across Synapse, for entities whose names must be unique there (projects) or in their parent. */
export function generateEntityName(
  entityType: 'project' | 'folder' | 'file' | 'table',
) {
  return `swc-e2e-${entityType}-entity-${randomUUID()}`
}

const entityPlace = 'Synapse'

export function entityUrlPathname(entityId: string) {
  return `/${entityPlace}:${entityId}`
}

export function getEntityIdFromPathname(pathname: string) {
  if (!pathname.includes(entityPlace)) {
    return ''
  }
  return pathname
    .replace(new RegExp(`.*${entityPlace}:`), '')
    .replace(/\/.*/, '')
}

async function createEntity(
  entity: Entity,
  accessToken: string,
): Promise<string> {
  const created = await createSynapseClient(
    accessToken,
  ).entityServicesClient.postRepoV1Entity({ entity })
  return created.id!
}

/** Creates a project and returns its ID. */
export async function createProject(projectName: string, accessToken: string) {
  return createEntity(
    {
      name: projectName,
      concreteType: 'org.sagebionetworks.repo.model.Project',
    },
    accessToken,
  )
}

/** Creates a folder in the parent and returns its ID. */
export async function createFolder(
  folderName: string,
  parentId: string,
  accessToken: string,
) {
  return createEntity(
    {
      name: folderName,
      parentId,
      concreteType: 'org.sagebionetworks.repo.model.Folder',
    },
    accessToken,
  )
}

export async function deleteProject(projectId: string, accessToken: string) {
  await deleteEntity(projectId, true, accessToken)
}

async function uploadPart(
  { fileServicesClient }: SynapseClient,
  uploadId: string,
  partNumber: number,
  part: Buffer,
) {
  const { partPresignedUrls } =
    await fileServicesClient.postFileV1FileMultipartUploadIdPresignedUrlBatch({
      uploadId,
      batchPresignedUploadUrlRequest: {
        uploadId,
        contentType: PART_CONTENT_TYPE,
        partNumbers: [partNumber],
      },
    })
  const { uploadPresignedUrl, signedHeaders } = partPresignedUrls![0]
  // The presigned URL carries its own credentials; S3 rejects a request that also sends the Synapse Authorization
  const s3 = await request.newContext()
  try {
    const response = await s3.put(uploadPresignedUrl!, {
      data: part,
      headers: { 'Content-Type': PART_CONTENT_TYPE, ...signedHeaders },
    })
    if (!response.ok()) {
      throw new Error(
        `PUT part ${partNumber} of upload ${uploadId} → ${response.status()}: ${await response.text()}`,
      )
    }
  } finally {
    await s3.dispose()
  }
  const { addPartState, errorMessage } =
    await fileServicesClient.putFileV1FileMultipartUploadIdAddPartNumber({
      uploadId,
      partNumber,
      partMD5Hex: createHash('md5').update(part).digest('hex'),
    })
  if (addPartState !== 'ADD_SUCCESS') {
    throw new Error(
      `Adding part ${partNumber} of upload ${uploadId} failed: ${errorMessage}`,
    )
  }
}

/**
 * Uploads the content to Synapse's S3 storage through a multipart upload, as synapse-react-client's `uploadFile`
 * does: one part for files up to 5 MiB. Resumes an upload Synapse already has for the same file.
 * https://rest-docs.synapse.org/rest/POST/file/multipart.html
 */
export async function uploadFile(
  accessToken: string,
  fileName: string,
  fileContent: string,
  fileType: FileType,
): Promise<FileUploadComplete> {
  const content = Buffer.from(fileContent)
  const partSizeBytes = Math.max(
    MIN_PART_SIZE_BYTES,
    Math.ceil(content.length / MAX_NUMBER_OF_PARTS),
  )
  const uploadRequest: MultipartUploadRequest = {
    concreteType: 'org.sagebionetworks.repo.model.file.MultipartUploadRequest',
    contentType: fileType,
    contentMD5Hex: createHash('md5').update(content).digest('hex'),
    fileName,
    fileSizeBytes: content.length,
    partSizeBytes,
    storageLocationId: SYNAPSE_STORAGE_LOCATION_ID,
  }
  const synapseClient = createSynapseClient(accessToken)
  const { fileServicesClient } = synapseClient
  const { uploadId, partsState } =
    await fileServicesClient.postFileV1FileMultipart({
      multipartRequest: uploadRequest,
    })
  // partsState has one character per part: '1' once Synapse has the part
  const missingPartIndexes = [...partsState!].flatMap((state, index) =>
    state === '1' ? [] : [index],
  )
  await Promise.all(
    missingPartIndexes.map(index => {
      const start = index * partSizeBytes
      return uploadPart(
        synapseClient,
        uploadId!,
        index + 1,
        content.subarray(start, start + partSizeBytes),
      )
    }),
  )
  const { resultFileHandleId } =
    await fileServicesClient.putFileV1FileMultipartUploadIdComplete({
      uploadId: uploadId!,
    })
  return { fileHandleId: resultFileHandleId!, fileName }
}

/** Uploads the content and creates a file entity for it in the parent. */
export async function createFile(
  fileName: string,
  fileContent: string,
  fileType: FileType,
  parentId: string,
  accessToken: string,
) {
  const fileUpload = await uploadFile(
    accessToken,
    fileName,
    fileContent,
    fileType,
  )
  const fileEntityId = await createEntity(
    {
      name: fileUpload.fileName,
      parentId,
      concreteType: 'org.sagebionetworks.repo.model.FileEntity',
      dataFileHandleId: fileUpload.fileHandleId,
    },
    accessToken,
  )
  return { fileEntityId, fileHandleId: fileUpload.fileHandleId }
}

/**
 * Creates a wiki page on the entity: its root page, or a subpage of `parentWikiId`.
 * https://rest-docs.synapse.org/rest/POST/entity/ownerId/wiki2.html
 */
export async function createWikiPage(
  ownerEntityId: string,
  wikiPage: { title: string; markdown: string; parentWikiId?: string },
  accessToken: string,
) {
  return createSynapseClient(
    accessToken,
  ).wikiPageServices2Client.postRepoV1EntityOwnerIdWiki2({
    ownerId: ownerEntityId,
    v2WikiPage: wikiPage,
  })
}

/** The entity, at the version if one is given; anonymously without an access token. */
export async function getEntity(
  accessToken: string | undefined,
  entityId: string,
  versionNumber?: number,
): Promise<Entity> {
  const { entityServicesClient } = createSynapseClient(accessToken)
  return versionNumber === undefined
    ? entityServicesClient.getRepoV1EntityId({ id: entityId })
    : entityServicesClient.getRepoV1EntityIdVersionVersionNumber({
        id: entityId,
        versionNumber,
      })
}

export async function getEntityFileHandleId(
  accessToken: string | undefined,
  entityId: string,
  versionNumber?: number,
) {
  const entity = await getEntity(accessToken, entityId, versionNumber)
  if (entity.concreteType !== 'org.sagebionetworks.repo.model.FileEntity') {
    throw new Error(`${entityId} is a ${entity.concreteType}, not a file`)
  }
  return entity.dataFileHandleId
}

export async function deleteEntity(
  entityId: string,
  skipTrashCan: boolean,
  accessToken: string,
) {
  await createSynapseClient(
    accessToken,
  ).entityServicesClient.deleteRepoV1EntityId({ id: entityId, skipTrashCan })
}

/**
 * Deletes the file handle. Only the user that created it can delete it, and not while a file entity or wiki page
 * uses it.
 */
export async function deleteFileHandle(accessToken: string, handleId: string) {
  await createSynapseClient(
    accessToken,
  ).fileServicesClient.deleteFileV1FileHandleHandleId({ handleId })
  return handleId
}

/**
 * Deletes the file handle once its file entity is gone. An entity deleted with `skipTrashCan` sits in the trash can
 * briefly before it is purged, and its file handle can't be deleted until then.
 */
export async function deleteFileHandleWithRetry(
  accessToken: string,
  fileHandleId: string,
) {
  await expect
    .poll(
      async () => {
        try {
          await deleteFileHandle(accessToken, fileHandleId)
          return true
        } catch {
          return false
        }
      },
      {
        // retry after 5s, 10s, 15s, then every 30s until timeout
        intervals: [5_000, 10_000, 15_000, 30_000],
        timeout: 120_001,
      },
    )
    .toBe(true)
}
