import { QueryContextType, useQueryContext } from '@/components/index'
import { getTableQueryUseQueryOptions } from '@/components/QueryWrapper/TableQueryUseQueryOptions'
import { useSelectedRowsAtomValue } from '@/components/QueryWrapper/TableRowSelectionState'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  AsyncJobFailure,
  dispatchEntry,
  generateAsyncJobHandlers,
} from '@/mocks/msw/handlers/asyncJobHandlers'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import { MAX_DOWNLOAD_LIST_BATCH_SIZE } from '@/synapse-queries/download/useDownloadList'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  ASYNCHRONOUS_JOB_TOKEN,
  ENTITY_HEADERS,
  ENTITY_ID,
} from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  BUNDLE_MASK_QUERY_COLUMN_MODELS,
  BUNDLE_MASK_QUERY_SELECT_COLUMNS,
} from '@/utils/SynapseConstants'
import { AddToDownloadListRequest } from '@sage-bionetworks/synapse-client'
import {
  AddBatchOfFilesToDownloadListRequest,
  ColumnModel,
  ColumnTypeEnum,
  DATASET_CONCRETE_TYPE_VALUE,
  Entity,
  EntityHeader,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  Query,
  QueryBundleRequest,
  ReferenceList,
  Row,
} from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import {
  getDatasetFilesRequest,
  MAX_CONCURRENT_DOWNLOAD_LIST_ADDS,
  NO_FILES_IN_SELECTED_ROWS_MESSAGE,
  NO_NEW_FILES_ADDED_MESSAGE,
  TOO_MANY_SELECTED_ROWS_MESSAGE,
  useAddSelectedRowsToDownloadList,
} from './useAddSelectedRowsToDownloadList'

vi.mock('@/components/QueryContext', () => ({
  useQueryContext: vi.fn(),
}))
vi.mock('@/components/QueryWrapper/TableRowSelectionState', () => ({
  useSelectedRowsAtomValue: vi.fn(),
}))
vi.mock('@/components/ToastMessage/ToastMessage', () => ({
  displayToast: vi.fn(),
}))

const mockUseQueryContext = vi.mocked(useQueryContext)
const mockUseSelectedRowsAtomValue = vi.mocked(useSelectedRowsAtomValue)
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TABLE_ID = 'syn123'
const query: Query = { sql: `SELECT * FROM ${TABLE_ID}` }
const queryBundleRequest: QueryBundleRequest = {
  query,
  partMask: BUNDLE_MASK_QUERY_COLUMN_MODELS | BUNDLE_MASK_QUERY_SELECT_COLUMNS,
  entityId: TABLE_ID,
  concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
}
const nameColumn: ColumnModel = {
  id: '1',
  name: 'name',
  columnType: ColumnTypeEnum.STRING,
}
const idColumn: ColumnModel = {
  id: '2',
  name: 'id',
  columnType: ColumnTypeEnum.ENTITYID,
}

type AddResponse =
  | { numberOfFilesAdded: number }
  | { status: number; reason: string }

let batches: AddBatchOfFilesToDownloadListRequest[]
let queryAdds: AddToDownloadListRequest[]

/**
 * Renders the hook for a table, without waiting for the table or its query metadata to load, and chooses Add.
 * Resolves once the add has settled, with whether a Download List query cached before the add was invalidated.
 */
async function addSelectedRows(options: {
  concreteType: Entity['concreteType']
  selectedRows: Row[]
  /** The current version of each selected entity that is a dataset; the others are files. */
  datasets?: Record<string, number>
  response?: (
    body: AddBatchOfFilesToDownloadListRequest,
  ) => AddResponse | Promise<AddResponse>
  /** The number of files that adding a dataset's query adds, or the job's failure. */
  datasetResponse?: (
    request: AddToDownloadListRequest,
  ) => number | AsyncJobFailure
  /** How long each job status check takes; every mocked job completes on its first check. */
  jobStatusDelayMs?: number
}) {
  const {
    concreteType,
    selectedRows,
    datasets = {},
    response = body => ({ numberOfFilesAdded: body.batchToAdd.length }),
    datasetResponse = () => 0,
    jobStatusDelayMs = 0,
  } = options
  const entity: Entity = { id: TABLE_ID, name: 'table', concreteType }
  server.use(
    // Delays the job status checks, then falls through to the async job handlers below.
    http.get(`${REPO_ENDPOINT}${ASYNCHRONOUS_JOB_TOKEN(':id')}`, async () => {
      await delay(jobStatusDelayMs)
    }),
    http.post(`${REPO_ENDPOINT}${ENTITY_HEADERS}`, async ({ request }) => {
      const { references } = (await request.json()) as {
        references: ReferenceList
      }
      const results = references.map(
        ({ targetId }) =>
          ({
            id: targetId,
            name: targetId,
            type:
              targetId in datasets
                ? DATASET_CONCRETE_TYPE_VALUE
                : FILE_ENTITY_CONCRETE_TYPE_VALUE,
            versionNumber: datasets[targetId] ?? 1,
          }) as EntityHeader,
      )
      return HttpResponse.json({ results })
    }),
    ...generateAsyncJobHandlers(
      dispatchEntry(
        'org.sagebionetworks.repo.model.download.AddToDownloadListRequest',
        request => {
          queryAdds.push(request as AddToDownloadListRequest)
          const result = datasetResponse(request as AddToDownloadListRequest)
          return result instanceof AsyncJobFailure
            ? result
            : {
                concreteType:
                  'org.sagebionetworks.repo.model.download.AddToDownloadListResponse',
                numberOfFilesAdded: result,
              }
        },
      ),
      {
        asyncTypeServicePaths: {
          requestPath: '/repo/v1/download/list/add/async/start',
          responsePath: token =>
            `/repo/v1/download/list/add/async/get/${token}`,
        },
      },
    ),
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(TABLE_ID)}`, () =>
      HttpResponse.json(entity),
    ),
    http.post(`${REPO_ENDPOINT}/repo/v1/download/list/add`, async request => {
      const body =
        (await request.request.json()) as AddBatchOfFilesToDownloadListRequest
      batches.push(body)
      const result = await response(body)
      return 'status' in result
        ? HttpResponse.json(
            { reason: result.reason },
            { status: result.status },
          )
        : HttpResponse.json(result)
    }),
  )
  registerTableQueryResult(query, {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
    columnModels: [nameColumn, idColumn],
    selectColumns: [nameColumn, idColumn],
  })
  const { queryMetadataQueryOptions } = getTableQueryUseQueryOptions(
    queryBundleRequest,
    undefined,
    MOCK_CONTEXT_VALUE.keyFactory,
    MOCK_CONTEXT_VALUE.accessToken,
  )
  mockUseQueryContext.mockReturnValue({
    entityId: TABLE_ID,
    versionNumber: undefined,
    fileIdColumnName: undefined,
    fileVersionColumnName: undefined,
    queryMetadataQueryOptions,
    getCurrentQueryRequest: () => queryBundleRequest,
  } as QueryContextType)
  mockUseSelectedRowsAtomValue.mockReturnValue(selectedRows)

  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const downloadListQueryKey = [
    ...MOCK_CONTEXT_VALUE.keyFactory.getDownloadListBaseQueryKey(),
    'statistics',
  ]
  queryClient.setQueryData(downloadListQueryKey, {})
  const { result } = renderHook(() => useAddSelectedRowsToDownloadList(), {
    wrapper: wrapperFn,
  })
  await act(() => result.current.addSelectedRowsToDownloadList())
  // Every add ends with a toast; the mutation's callbacks have run once it is no longer pending.
  await waitFor(() => {
    expect(mockDisplayToast).toHaveBeenCalled()
    expect(result.current.isPending).toBe(false)
  })
  return {
    isDownloadListInvalidated:
      queryClient.getQueryState(downloadListQueryKey)?.isInvalidated ?? false,
  }
}

describe('useAddSelectedRowsToDownloadList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    batches = []
    queryAdds = []
  })

  it("loads the table and its columns when they aren't cached, so file view rows keep their row versions", async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
      selectedRows: [
        { rowId: 1, versionNumber: 4, values: ['a.txt', 'syn1'] },
        { rowId: 2, versionNumber: 7, values: ['b.txt', 'syn2'] },
      ],
    })

    expect(batches).toEqual([
      {
        batchToAdd: [
          { fileEntityId: 'syn1', versionNumber: 4 },
          { fileEntityId: 'syn2', versionNumber: 7 },
        ],
      },
    ])
    expect(mockDisplayToast).toHaveBeenCalledWith(
      '2 files were added to your Download List.',
      'success',
      expect.anything(),
    )
  })

  it("adds each selected dataset as the files it contains, querying a dataset at its current version without a version, since it isn't a snapshot", async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
      selectedRows: [
        { rowId: 1, versionNumber: 4, values: ['a.txt', 'syn1'] },
        { rowId: 5, versionNumber: 2, values: ['dataset', 'syn5'] },
        { rowId: 6, versionNumber: 1, values: ['snapshot', 'syn6'] },
      ],
      datasets: { syn5: 2, syn6: 3 },
      datasetResponse: () => 10,
    })

    expect(batches).toEqual([
      { batchToAdd: [{ fileEntityId: 'syn1', versionNumber: 4 }] },
    ])
    // The dataset queries are sent together, in either order.
    expect(queryAdds.map(request => request.query?.sql)).toHaveLength(2)
    expect(queryAdds.map(request => request.query?.sql)).toEqual(
      expect.arrayContaining(['SELECT * FROM syn5', 'SELECT * FROM syn6.1']),
    )
    expect(mockDisplayToast).toHaveBeenCalledWith(
      '21 files were added to your Download List.',
      'success',
      expect.anything(),
    )
  })

  it("waits for every request before showing the server's reason for a failed dataset add, and refreshes the Download List the files were added to", async () => {
    let isBatchAdded = false
    let wasBatchAddedWhenReported: boolean | undefined
    mockDisplayToast.mockImplementationOnce(() => {
      wasBatchAddedWhenReported = isBatchAdded
      return () => {}
    })
    const { isDownloadListInvalidated } = await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: [
        { values: ['a.txt', 'syn1'] },
        { values: ['dataset', 'syn5'] },
      ],
      datasets: { syn5: 1 },
      // The batch outlasts the dataset job, which fails at once.
      response: async body => {
        await delay(300)
        isBatchAdded = true
        return { numberOfFilesAdded: body.batchToAdd.length }
      },
      datasetResponse: () =>
        new AsyncJobFailure(400, {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: 'Download list is full',
        }),
    })

    expect(mockDisplayToast).toHaveBeenCalledWith(
      'Download list is full',
      'danger',
    )
    expect(wasBatchAddedWhenReported).toBe(true)
    expect(isDownloadListInvalidated).toBe(true)
  })

  it(`runs at most ${MAX_CONCURRENT_DOWNLOAD_LIST_ADDS} dataset adds at once`, async () => {
    const datasetIds = Array.from(
      { length: MAX_CONCURRENT_DOWNLOAD_LIST_ADDS * 2 },
      (_, index) => `syn${index + 10}`,
    )
    // The add begins with the entity type lookup; status checks before it are for the table's query job.
    let isAdding = false
    let running = 0
    let mostRunning = 0
    const onRequestStart = ({ request }: { request: Request }) => {
      if (request.url.endsWith(ENTITY_HEADERS)) {
        isAdding = true
      }
      if (request.url.endsWith('/download/list/add/async/start')) {
        running++
        mostRunning = Math.max(mostRunning, running)
      }
    }
    // Each mocked job completes on its first status check, which is held so that the jobs overlap.
    const onResponse = ({ request }: { request: Request }) => {
      if (isAdding && request.url.includes('/asynchronous/job/')) {
        running--
      }
    }
    server.events.on('request:start', onRequestStart)
    server.events.on('response:mocked', onResponse)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
      server.events.removeListener('response:mocked', onResponse)
    })

    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: datasetIds.map(id => ({ values: ['dataset', id] })),
      datasets: Object.fromEntries(datasetIds.map(id => [id, 1])),
      datasetResponse: () => 1,
      jobStatusDelayMs: 250,
    })

    expect(queryAdds).toHaveLength(datasetIds.length)
    expect(mostRunning).toBe(MAX_CONCURRENT_DOWNLOAD_LIST_ADDS)
    expect(mockDisplayToast).toHaveBeenCalledWith(
      `${datasetIds.length} files were added to your Download List.`,
      'success',
      expect.anything(),
    )
  })

  it("adds a dataset without a known version at its current version, and sends no batch when there's no file", async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: [{ values: ['dataset', 'syn5'] }],
      datasets: { syn5: 1 },
      datasetResponse: () => 3,
    })

    expect(batches).toEqual([])
    expect(queryAdds.map(request => request.query?.sql)).toEqual([
      'SELECT * FROM syn5',
    ])
    expect(mockDisplayToast).toHaveBeenCalledWith(
      '3 files were added to your Download List.',
      'success',
      expect.anything(),
    )
  })

  it("reports the server's count, and warns when it added nothing", async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: [{ values: ['a.txt', 'syn1'] }],
      response: () => ({ numberOfFilesAdded: 0 }),
    })

    expect(batches).toHaveLength(1)
    expect(mockDisplayToast).toHaveBeenCalledWith(
      NO_NEW_FILES_ADDED_MESSAGE,
      'warning',
    )
  })

  it('sends nothing and says so when the selected rows have no files', async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: [{ values: ['a.txt', null] }],
    })

    expect(batches).toEqual([])
    expect(mockDisplayToast).toHaveBeenCalledWith(
      NO_FILES_IN_SELECTED_ROWS_MESSAGE,
      'warning',
    )
  })

  it('sends nothing and says so when more items are selected than one request can add', async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: Array.from(
        { length: MAX_DOWNLOAD_LIST_BATCH_SIZE + 1 },
        (_, index) => ({ values: [`file ${index}`, `syn${index + 1}`] }),
      ),
    })

    expect(batches).toEqual([])
    expect(mockDisplayToast).toHaveBeenCalledWith(
      TOO_MANY_SELECTED_ROWS_MESSAGE,
      'warning',
    )
  })

  it('adds the most items one request carries in a single request', async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: Array.from(
        { length: MAX_DOWNLOAD_LIST_BATCH_SIZE },
        (_, index) => ({ values: [`file ${index}`, `syn${index + 1}`] }),
      ),
    })

    expect(batches.map(batch => batch.batchToAdd.length)).toEqual([
      MAX_DOWNLOAD_LIST_BATCH_SIZE,
    ])
  })

  it("shows the server's reason when the add fails", async () => {
    await addSelectedRows({
      concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
      selectedRows: [{ values: ['a.txt', 'syn1'] }],
      response: () => ({ status: 400, reason: 'Download list is full' }),
    })

    expect(mockDisplayToast).toHaveBeenCalledWith(
      'Download list is full',
      'danger',
    )
  })
})

describe('getDatasetFilesRequest', () => {
  const datasetCurrentVersions = new Map([['syn5', 3]])
  const sqlFor = (fileEntityId: string, versionNumber?: number) =>
    getDatasetFilesRequest(
      { fileEntityId, versionNumber },
      datasetCurrentVersions,
    )?.query?.sql

  it.each([
    ['no version', undefined, 'SELECT * FROM syn5'],
    ['the current, in-progress version', 3, 'SELECT * FROM syn5'],
    ['a snapshot version', 2, 'SELECT * FROM syn5.2'],
  ])('queries a dataset with %s', (_, versionNumber, sql) => {
    expect(sqlFor('syn5', versionNumber)).toBe(sql)
  })

  it('queries a dataset by its syn ID when the row has only its number', () => {
    expect(sqlFor('5')).toBe('SELECT * FROM syn5')
  })

  it('returns nothing for an item that is not a dataset', () => {
    expect(sqlFor('syn1', 1)).toBeUndefined()
  })
})
