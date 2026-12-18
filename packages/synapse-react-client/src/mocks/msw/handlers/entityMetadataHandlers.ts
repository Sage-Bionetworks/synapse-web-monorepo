import { ENTITY, ENTITY_ID } from '@/utils/APIConstants'
import {
  BatchFileHandleCopyRequest,
  BatchFileHandleCopyResult,
  SnapshotRequest,
  SnapshotResponse,
  TableUpdateTransactionRequest,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import { Entity } from '@sage-bionetworks/synapse-types'
import { delay, http, HttpResponse } from 'msw'
import { dispatchEntry, generateAsyncJobHandlers } from './asyncJobHandlers'

export const MOCK_COPIED_FILE_HANDLE_ID = '9876543'
export const MOCK_SNAPSHOT_VERSION_NUMBER = 7

/** Echoes the saved entity back for `PUT /repo/v1/entity/:id`, as the backend does, with a new etag. */
export function getUpdateEntityHandler(
  backendOrigin: string,
  onRequest?: (entity: Entity) => void,
) {
  return http.put<{ entityId: string }, Entity>(
    `${backendOrigin}${ENTITY_ID(':entityId')}`,
    async ({ request }) => {
      const entity = await request.json()
      onRequest?.(entity)
      return HttpResponse.json({ ...entity, etag: crypto.randomUUID() })
    },
  )
}

export type CreateEntityHandlerOptions = {
  /** The ID the backend gives the new entity */
  id?: string
  onRequest?: (entity: Entity) => void
  /** A status of 400 or more fails the request with `reason` */
  status?: number
  reason?: string
}

/** Echoes the new entity back for `POST /repo/v1/entity`, as the backend does, with its new ID; or fails it. */
export function getCreateEntityHandler(
  backendOrigin: string,
  options: CreateEntityHandlerOptions = {},
) {
  const {
    id = 'syn100',
    onRequest,
    status = 201,
    reason = 'Server error',
  } = options
  return http.post<never, Entity>(
    `${backendOrigin}${ENTITY}`,
    async ({ request }) => {
      const entity = await request.json()
      onRequest?.(entity)
      return HttpResponse.json(
        status < 400
          ? { ...entity, id, etag: crypto.randomUUID() }
          : { reason },
        { status },
      )
    },
  )
}

/** Copies the requested file handles for `POST /file/v1/filehandles/copy`, applying the new file name and content type. */
export function getCopyFileHandlesHandler(
  backendOrigin: string,
  onRequest?: (request: BatchFileHandleCopyRequest) => void,
) {
  return http.post<never, BatchFileHandleCopyRequest>(
    `${backendOrigin}/file/v1/filehandles/copy`,
    async ({ request }) => {
      const batchRequest = await request.json()
      onRequest?.(batchRequest)
      const response: BatchFileHandleCopyResult = {
        copyResults: (batchRequest.copyRequests ?? []).map(copyRequest => ({
          originalFileHandleId: copyRequest.originalFile?.fileHandleId,
          newFileHandle: {
            id: MOCK_COPIED_FILE_HANDLE_ID,
            concreteType: 'org.sagebionetworks.repo.model.file.S3FileHandle',
            fileName: copyRequest.newFileName,
            contentType: copyRequest.newContentType,
          },
        })),
      }
      return HttpResponse.json(response, { status: 201 })
    },
  )
}

export type CreateTableVersionHandlerOptions = {
  versionNumber?: number
  /** Never respond, to show the in-progress state */
  pending?: boolean
  onSnapshotRequest?: (request: SnapshotRequest) => void
  onTransactionRequest?: (request: TableUpdateTransactionRequest) => void
}

/**
 * Handlers that create a new table/view/dataset version: `POST /repo/v1/entity/:id/table/snapshot` (TableEntity) and
 * the snapshotting table update transaction (views and datasets).
 */
export function getCreateTableVersionHandlers(
  backendOrigin: string,
  options: CreateTableVersionHandlerOptions = {},
) {
  const {
    versionNumber = MOCK_SNAPSHOT_VERSION_NUMBER,
    pending = false,
    onSnapshotRequest,
    onTransactionRequest,
  } = options
  const transactionStartPath = `${ENTITY_ID(':entityId')}/table/transaction/async/start`

  const snapshotHandler = http.post<{ entityId: string }, SnapshotRequest>(
    `${backendOrigin}${ENTITY_ID(':entityId')}/table/snapshot`,
    async ({ request }) => {
      onSnapshotRequest?.(await request.json())
      if (pending) {
        await delay('infinite')
      }
      return HttpResponse.json<SnapshotResponse>(
        { snapshotVersionNumber: versionNumber },
        { status: 201 },
      )
    },
  )

  if (pending) {
    return [
      snapshotHandler,
      http.post(`${backendOrigin}${transactionStartPath}`, async () => {
        await delay('infinite')
      }),
    ]
  }

  return [
    snapshotHandler,
    ...generateAsyncJobHandlers(
      dispatchEntry(
        'org.sagebionetworks.repo.model.table.TableUpdateTransactionRequest',
        request => {
          onTransactionRequest?.(request)
          return {
            concreteType:
              'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse',
            results: [],
            snapshotVersionNumber: versionNumber,
          } satisfies TableUpdateTransactionResponse
        },
      ),
      {
        backendOrigin,
        asyncTypeServicePaths: {
          requestPath: transactionStartPath,
          responsePath: token =>
            `${ENTITY_ID(':entityId')}/table/transaction/async/get/${token}`,
        },
      },
    ),
  ]
}
