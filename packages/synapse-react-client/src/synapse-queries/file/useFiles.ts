import {
  getNbConvertUrl,
  getNotebookRetrievalErrorMessage,
  NOTEBOOK_ACCEPT_HEADER,
} from '@/components/FilePreview/nbconvert'
import {
  MAX_PREVIEW_TEXT_BYTES,
  PREVIEW_IMAGE_GC_TIME_MS,
  truncatePreviewText,
} from '@/components/FilePreview/previewLimits'
import {
  decodeFirstTiffImage,
  toPngBlob,
} from '@/components/FilePreview/tiffImage'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { fetchBlob, useCreateUrlForData } from '@/utils/hooks'
import { SynapseClient as GeneratedSynapseClient } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { isFileEntity } from '@/utils/types/IsType'
import { useGetEntity } from '../entity/useEntity'
import {
  BatchFileRequest,
  BatchFileResult,
  FileEntity,
  FileHandle,
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import {
  useQuery,
  useQueryClient,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query'
import { cloneDeep } from 'lodash-es'
import { useEffect, useMemo } from 'react'

export type StablePresignedUrl = {
  dataUrl?: string
  queryResult: UseQueryResult<Blob, SynapseClientError>
}

export function useGetStablePresignedUrl(
  fileHandleAssociation: FileHandleAssociation,
  forceAnonymous: boolean = false,
  options?: Partial<
    Omit<UseQueryOptions<Blob, SynapseClientError>, 'staleTime'>
  >,
): StablePresignedUrl | undefined {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryFn = async () => {
    const batchFileResult = await SynapseClient.getFiles(
      {
        requestedFiles: [fileHandleAssociation],
        includeFileHandles: false,
        includePreSignedURLs: true,
        includePreviewPreSignedURLs: false,
      },
      forceAnonymous ? undefined : accessToken,
    )
    return await fetchBlob(batchFileResult.requestedFiles[0].preSignedURL!)
  }
  const queryResult = useQuery({
    ...options,
    queryKey: keyFactory.getStablePresignedUrlFromFHAQueryKey(
      fileHandleAssociation,
      forceAnonymous,
    ),
    queryFn,
    staleTime: Infinity,
  })
  const { data: blob, error } = queryResult

  useEffect(() => {
    if (error) {
      console.error(
        `Failed to fetch file object. See network log for details: FileHandleAssociation=${JSON.stringify(
          fileHandleAssociation,
        )}`,
      )
    }
  }, [error, fileHandleAssociation])
  return { dataUrl: useCreateUrlForData(blob), queryResult }
}

export function useGetPresignedUrlContent(
  fileHandle: FileHandle,
  request: BatchFileRequest,
  maxFileSizeBytes?: number,
  options?: Partial<
    Omit<UseQueryOptions<string, SynapseClientError>, 'staleTime'>
  >,
) {
  if (request.requestedFiles.length !== 1) {
    console.warn('useGetPresignedUrlContent only supports one file at a time')
  }
  const { accessToken, keyFactory } = useSynapseContext()
  const queryFn = async () => {
    const batchFileResult = await SynapseClient.getFiles(request, accessToken)
    const data = await SynapseClient.getFileHandleContent(
      fileHandle,
      batchFileResult.requestedFiles[0].preSignedURL!,
      maxFileSizeBytes,
    )
    return data
  }
  return useQuery<string, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getPresignedUrlContentQueryKey(
      fileHandle,
      request,
      maxFileSizeBytes,
    ),
    queryFn,
    staleTime: Infinity,
  })
}

async function getPresignedUrlContentFromFHA(
  fileHandleAssociation: FileHandleAssociation,
  accessToken: string | undefined,
) {
  const batchFileResult = await SynapseClient.getFiles(
    {
      requestedFiles: [fileHandleAssociation],
      includeFileHandles: true,
      includePreSignedURLs: true,
      includePreviewPreSignedURLs: false,
    },
    accessToken,
  )
  const { fileHandle, preSignedURL, failureCode } =
    batchFileResult.requestedFiles[0] ?? {}
  if (!fileHandle || !preSignedURL) {
    throw new Error(
      `Could not download ${fileHandleAssociation.associateObjectId}: ${failureCode ?? 'no file handle returned'}`,
    )
  }
  return SynapseClient.getFileHandleContent(fileHandle, preSignedURL)
}

export function useGetPresignedUrlContentFromFHA(
  fileHandleAssociation: FileHandleAssociation,
  forceAnonymous: boolean = false,
  options?: Partial<
    Omit<UseQueryOptions<string, SynapseClientError>, 'staleTime'>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery<string, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getPresignedUrlFromFHAContentQueryKey(
      fileHandleAssociation,
      forceAnonymous,
    ),
    queryFn: () =>
      getPresignedUrlContentFromFHA(
        fileHandleAssociation,
        forceAnonymous ? undefined : accessToken,
      ),
    staleTime: Infinity,
  })
}

/**
 * A presigned URL for the file in a file handle association. Synapse presigned URLs expire, so request one just before
 * it is used.
 * @throws if Synapse does not return a URL, e.g. because the caller may not download the file
 */
export async function getPresignedFileUrl(
  synapseClient: GeneratedSynapseClient,
  fileHandleAssociation: FileHandleAssociation,
): Promise<string> {
  const { requestedFiles } =
    await synapseClient.fileServicesClient.postFileV1FileHandleBatch({
      batchFileRequest: {
        requestedFiles: [fileHandleAssociation],
        includeFileHandles: false,
        includePreSignedURLs: true,
        includePreviewPreSignedURLs: false,
      },
    })
  const { preSignedURL, failureCode } = requestedFiles?.[0] ?? {}
  if (!preSignedURL) {
    throw new Error(
      `Could not download ${fileHandleAssociation.associateObjectId}: ${failureCode ?? 'no presigned URL returned'}`,
    )
  }
  return preSignedURL
}

/**
 * Get a presigned URL for the file in a file handle association, for a player that streams the file from it. The URL
 * expires, so each mount asks for a new one, and a mounted caller keeps the URL it started with.
 */
export function useGetPresignedFileUrl(
  fileHandleAssociation: FileHandleAssociation,
  options?: Partial<
    Omit<UseQueryOptions<string, Error>, 'staleTime' | 'queryKey' | 'queryFn'>
  >,
): UseQueryResult<string, Error> {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery<string, Error>({
    gcTime: 0,
    ...options,
    queryKey: keyFactory.getPresignedFileUrlQueryKey(fileHandleAssociation),
    queryFn: () => getPresignedFileUrl(synapseClient, fileHandleAssociation),
    staleTime: Infinity,
  })
}

/**
 * Downloads the start of a file as UTF-8 text, truncated by truncatePreviewText. A non-2xx response rejects with an
 * Error whose message is the response's status text, which may be empty.
 */
async function fetchPreviewText(presignedUrl: string): Promise<string> {
  // No Content-Type header: GCS signs it into the URL, so sending one fails the request with a 403 (SWC-5014)
  const response = await fetch(presignedUrl, {
    method: 'GET',
    mode: 'cors',
    cache: 'no-cache',
    headers: { Range: `bytes=0-${MAX_PREVIEW_TEXT_BYTES - 1}` },
  })
  // No byte range of an empty file can be satisfied, so storage answers a ranged GET of one with 416
  if (response.status === 416) {
    return ''
  }
  if (!response.ok) {
    throw new Error(response.statusText)
  }
  // A UTF-8 character is at most 3 bytes per UTF-16 code unit, so a response that fills the requested range always
  // holds more than MAX_PREVIEW_TEXT_LENGTH code units; one cut off by the range is then truncated as well.
  return truncatePreviewText(await response.text())
}

/**
 * Get the text shown in a preview of a file: its first MAX_PREVIEW_TEXT_LENGTH characters, followed by '...' when the
 * file is longer. Unlike {@link useGetPresignedUrlContentFromFHA}, files of any size can be previewed.
 */
export function useGetPreviewText(
  fileHandleAssociation: FileHandleAssociation,
  options?: Partial<
    Omit<UseQueryOptions<string, Error>, 'staleTime' | 'queryKey' | 'queryFn'>
  >,
): UseQueryResult<string, Error> {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery<string, Error>({
    ...options,
    queryKey: keyFactory.getPreviewTextQueryKey(fileHandleAssociation),
    queryFn: async () =>
      fetchPreviewText(
        await getPresignedFileUrl(synapseClient, fileHandleAssociation),
      ),
    staleTime: Infinity,
  })
}

export type TiffPreviewPng = {
  png: Blob
  width: number
  height: number
}

export type TiffPreviewPngResult = {
  /** An object URL of the PNG, released when the caller unmounts */
  pngUrl?: string
  width?: number
  height?: number
  queryResult: UseQueryResult<TiffPreviewPng, Error>
}

/**
 * Get the first image of a TIFF file, which browsers cannot show natively, as a PNG. The PNG is cached for
 * PREVIEW_IMAGE_GC_TIME_MS once no caller uses it.
 */
export function useGetTiffPreviewPng(
  fileHandleAssociation: FileHandleAssociation,
  options?: Partial<
    Omit<
      UseQueryOptions<TiffPreviewPng, Error>,
      'staleTime' | 'queryKey' | 'queryFn'
    >
  >,
): TiffPreviewPngResult {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryResult = useQuery<TiffPreviewPng, Error>({
    gcTime: PREVIEW_IMAGE_GC_TIME_MS,
    ...options,
    queryKey: keyFactory.getTiffPreviewPngQueryKey(fileHandleAssociation),
    queryFn: async () => {
      const response = await fetch(
        await getPresignedFileUrl(synapseClient, fileHandleAssociation),
      )
      if (!response.ok) {
        throw new Error(response.statusText)
      }
      const image = await decodeFirstTiffImage(await response.arrayBuffer())
      return {
        png: await toPngBlob(image),
        width: image.width,
        height: image.height,
      }
    },
    staleTime: Infinity,
  })
  const { data } = queryResult
  return {
    pngUrl: useCreateUrlForData(data?.png),
    width: data?.width,
    height: data?.height,
    queryResult,
  }
}

/**
 * Get a Jupyter notebook (.ipynb) converted to HTML by the stack's nbconvert service.
 */
export function useGetNotebookPreviewHtml(
  fileHandleAssociation: FileHandleAssociation,
  options?: Partial<
    Omit<UseQueryOptions<string, Error>, 'staleTime' | 'queryKey' | 'queryFn'>
  >,
): UseQueryResult<string, Error> {
  const { accessToken, synapseClient, keyFactory } = useSynapseContext()
  return useQuery<string, Error>({
    ...options,
    queryKey: keyFactory.getNotebookPreviewHtmlQueryKey(fileHandleAssociation),
    queryFn: async () => {
      const presignedUrl = await getPresignedFileUrl(
        synapseClient,
        fileHandleAssociation,
      )
      const response = await fetch(
        getNbConvertUrl(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          presignedUrl,
        ),
        {
          headers: {
            Accept: NOTEBOOK_ACCEPT_HEADER,
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
        },
      )
      if (!response.ok) {
        throw new Error(getNotebookRetrievalErrorMessage(response.statusText))
      }
      return response.text()
    },
    staleTime: Infinity,
  })
}

/**
 * Get a blob containing the image data for the avatar of a Synapse user. Returns null if the user does not have a profile image.
 */
export function useGetProfileImage(
  userId: string,
  options?: Partial<
    Omit<UseQueryOptions<Blob | null, SynapseClientError>, 'staleTime'>
  >,
) {
  const { keyFactory } = useSynapseContext()
  const queryFn = async () => {
    const presignedUrl =
      await SynapseClient.getProfilePicPreviewPresignedUrl(userId)
    if (presignedUrl) {
      // Fetch the presigned URL right away because it will expire
      const data = await fetch(presignedUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-cache',
      })
      return await data.blob()
    }
    return null
  }
  return useQuery<Blob | null, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getProfileImageQueryKey(userId),
    queryFn,
    staleTime: Infinity,
  })
}

/**
 * Get a batch of file handle data from the backend.
 *
 * This hook does not support fetching pre-signed URLs. In most web UI cases, you will want to either request the presigned
 * URL upon an invoked action (e.g. a "download" button is clicked) or use {@link SynapseClient#getPortalFileHandleServletUrl}
 * @param request
 * @param options
 */
export function useGetFileBatch(
  request: BatchFileRequest,
  options?: Partial<UseQueryOptions<BatchFileResult, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const queryFn = async () => {
    const response = await SynapseClient.getFiles(request, accessToken)

    // Update the cache with the individual file handle results, in case this was a batch
    response.requestedFiles.forEach(fileResult => {
      const requestedItem = request.requestedFiles.find(
        fha => fha.fileHandleId === fileResult.fileHandleId,
      )!
      const atomicRequest: BatchFileRequest = {
        ...cloneDeep(request),
        requestedFiles: [requestedItem],
      }
      const atomicResult: BatchFileResult = {
        requestedFiles: [fileResult],
      }
      queryClient.setQueryData(
        keyFactory.getBatchOfFiles(atomicRequest),
        atomicResult,
      )
    })
    return response
  }

  if (request.includePreSignedURLs || request.includePreviewPreSignedURLs) {
    // Don't use this hook if you need pre-signed URLs. They expire every 30 seconds, so you will either end up giving the
    // user an expired URL, or making requests to the backend more frequently than necessary.
    throw new Error('useGetFileBatch does not support pre-signed URLs.')
  }

  return useQuery<BatchFileResult, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getBatchOfFiles(request),
    queryFn,
  })
}

export function useFileContent(
  fileURL: string,
  options?: Partial<UseQueryOptions<string>>,
) {
  const { keyFactory } = useSynapseContext()
  const queryFn = async () => {
    try {
      if (!fileURL) {
        throw new Error(`File URL must be set`)
      }
      // Fetch the raw file contents from the latest tag
      const fileResponse = await fetch(fileURL)
      if (!fileResponse.ok) {
        throw new Error(`Error fetching file: ${fileResponse.statusText}`)
      }

      return await fileResponse.text()
    } catch (error) {
      console.error(error)
    }
    return ''
  }
  return useQuery<string>({
    ...options,
    queryKey: keyFactory.getFileContentKey(fileURL),
    queryFn,
  })
}

/**
 * Get the content of a file and parse it as JSON. Parsing happens in the `queryFn` so that invalid JSON fails the
 * query, and the parsed value is what gets cached.
 */
export function useGetJsonContentFromFHA<T = unknown>(
  fileHandleAssociation: FileHandleAssociation,
  forceAnonymous: boolean = false,
  options?: Partial<
    Omit<
      UseQueryOptions<T, SynapseClientError | Error>,
      'staleTime' | 'queryKey' | 'queryFn'
    >
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery<T, SynapseClientError | Error>({
    ...options,
    queryKey: keyFactory.getPresignedUrlFromFHAJsonContentQueryKey(
      fileHandleAssociation,
      forceAnonymous,
    ),
    queryFn: async () => {
      const content = await getPresignedUrlContentFromFHA(
        fileHandleAssociation,
        forceAnonymous ? undefined : accessToken,
      )
      try {
        return JSON.parse(content) as T
      } catch (e) {
        throw new Error(
          `${fileHandleAssociation.associateObjectId} does not contain valid JSON: ${String(e)}`,
        )
      }
    },
    staleTime: Infinity,
  })
}

/**
 * Fetches a FileEntity and, unless `fetchContent` is false, its content parsed as JSON.
 * Returns both query results; the content query stays pending (disabled) until a FileEntity has loaded.
 */
export function useGetJsonFileEntityContent<T = unknown>(
  entityId: string | undefined,
  options: { fetchContent?: boolean } = {},
) {
  const { fetchContent = true } = options
  const entityQuery = useGetEntity<FileEntity>(entityId)
  const entity = entityQuery.data
  const entityIdOrEmpty = entity?.id ?? ''
  const fileHandleId = entity?.dataFileHandleId ?? ''
  const fileHandleAssociation = useMemo(
    () => ({
      associateObjectId: entityIdOrEmpty,
      associateObjectType: FileHandleAssociateType.FileEntity,
      fileHandleId,
    }),
    [entityIdOrEmpty, fileHandleId],
  )
  const contentQuery = useGetJsonContentFromFHA<T>(
    fileHandleAssociation,
    false,
    // Only a FileEntity has content; e.g. a Folder with the same name is reported by the caller
    { enabled: fetchContent && entity != null && isFileEntity(entity) },
  )
  return { entityQuery, contentQuery }
}
