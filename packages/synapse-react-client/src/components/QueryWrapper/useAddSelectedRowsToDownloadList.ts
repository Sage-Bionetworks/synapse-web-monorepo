import { useQueryContext } from '@/components/QueryContext'
import { useSelectedRowsAtomValue } from '@/components/QueryWrapper/TableRowSelectionState'
import { displayFilesWereAddedToDownloadListSuccess } from '@/components/download_list/DownloadConfirmationUtils'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useGetEntityQueryOptions } from '@/synapse-queries'
import { addToDownloadList } from '@/synapse-queries/download/addToDownloadList'
import { MAX_DOWNLOAD_LIST_BATCH_SIZE } from '@/synapse-queries/download/useDownloadList'
import { useSynapseContext } from '@/utils'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import { normalizeSynPrefix } from '@/utils/functions/EntityTypeUtils'
import {
  AddToDownloadListRequest,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  DATASET_CONCRETE_TYPE_VALUE,
  DownloadListItem,
  Table,
} from '@sage-bionetworks/synapse-types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import pLimit from 'p-limit'
import { useCallback } from 'react'
import {
  getDownloadListFileColumns,
  getDownloadListItems,
} from './downloadListFiles'

export const NO_FILES_IN_SELECTED_ROWS_MESSAGE =
  'The selected rows have no files to add to your Download List.'
export const TOO_MANY_SELECTED_ROWS_MESSAGE = `Select at most ${MAX_DOWNLOAD_LIST_BATCH_SIZE.toLocaleString()} files and datasets to add to your Download List at once.`
export const NO_NEW_FILES_ADDED_MESSAGE =
  'No new files were added to your Download List.'

/**
 * The most add requests sent at once, about as many dataset rows as a user selects at a time. Synapse answers a user's
 * requests beyond its concurrent-connection limit with 429, which the client retries with exponential backoff; a cap
 * keeps a large selection from starting hundreds of jobs at once and pushing those backoffs high.
 */
export const MAX_CONCURRENT_DOWNLOAD_LIST_ADDS = 10

/**
 * Returns the item's dataset query when it is one of the given datasets. A dataset's current version is always its
 * in-progress version, which has no snapshot to query, so that version is queried without a version number.
 *
 * @param datasetCurrentVersions the current version of each dataset, by its ID with the `syn` prefix
 */
export function getDatasetFilesRequest(
  { fileEntityId, versionNumber }: DownloadListItem,
  datasetCurrentVersions: ReadonlyMap<string, number | undefined>,
): AddToDownloadListRequest | undefined {
  const datasetId = normalizeSynPrefix(fileEntityId)
  if (!datasetCurrentVersions.has(datasetId)) {
    return undefined
  }
  const isCurrentVersion =
    versionNumber == null ||
    versionNumber === datasetCurrentVersions.get(datasetId)
  return {
    concreteType:
      'org.sagebionetworks.repo.model.download.AddToDownloadListRequest',
    query: {
      sql: `SELECT * FROM ${datasetId}${isCurrentVersion ? '' : `.${versionNumber}`}`,
    },
  }
}

/** The current version of each of the items that is a dataset, by its ID with the `syn` prefix. */
async function getDatasetCurrentVersions(
  synapseClient: SynapseContextType['synapseClient'],
  items: readonly DownloadListItem[],
): Promise<Map<string, number | undefined>> {
  const entityIds = new Set(
    items.map(item => normalizeSynPrefix(item.fileEntityId)),
  )
  // Headers requested without a version are of the current version.
  const { results = [] } =
    await synapseClient.entityServicesClient.postRepoV1EntityHeader({
      referenceList: {
        references: [...entityIds].map(targetId => ({ targetId })),
      },
    })
  return new Map(
    results
      .filter(header => header.type === DATASET_CONCRETE_TYPE_VALUE)
      .map(header => [header.id!, header.versionNumber]),
  )
}

/**
 * Adds files and datasets to the Download List, each dataset as the files it contains, and returns how many files the
 * server added. The files go in one all-or-nothing batch and each dataset in a request of its own, so a failed request
 * can leave the others' files on the list. Settles once every request has, rejecting with the first failure.
 */
async function addFilesAndDatasetsToDownloadList(
  synapseClient: SynapseContextType['synapseClient'],
  items: DownloadListItem[],
): Promise<number> {
  const datasetCurrentVersions = await getDatasetCurrentVersions(
    synapseClient,
    items,
  )
  const files: DownloadListItem[] = []
  const datasetRequests: AddToDownloadListRequest[] = []
  for (const item of items) {
    const datasetRequest = getDatasetFilesRequest(item, datasetCurrentVersions)
    if (datasetRequest) {
      datasetRequests.push(datasetRequest)
    } else {
      files.push(item)
    }
  }
  const limit = pLimit(MAX_CONCURRENT_DOWNLOAD_LIST_ADDS)
  // The batch request skips datasets, but adding a query of a dataset adds the files it contains. Every request is
  // awaited, even after one fails, so the add stays pending, and the Download List unread, until no job is still adding.
  const results = await Promise.allSettled([
    ...(files.length > 0
      ? [
          limit(() =>
            synapseClient.downloadListServicesClient.postRepoV1DownloadListAdd({
              addBatchOfFilesToDownloadListRequest: { batchToAdd: files },
            }),
          ),
        ]
      : []),
    ...datasetRequests.map(request =>
      limit(() => addToDownloadList(synapseClient, request)),
    ),
  ])
  let numberOfFilesAdded = 0
  for (const result of results) {
    if (result.status === 'rejected') {
      throw result.reason
    }
    numberOfFilesAdded += result.value.numberOfFilesAdded ?? 0
  }
  return numberOfFilesAdded
}

/**
 * Adds the files and datasets of the selected rows of the current query to the Download List, each dataset as the files
 * it contains, without a confirmation step, and reports how many files the server added in a toast. The files are added
 * in one all-or-nothing request, so at most MAX_DOWNLOAD_LIST_BATCH_SIZE items can be added at once.
 *
 * Each row's item is chosen as for adding the whole result; see `getDownloadListFileColumns` and
 * `getDownloadListItems`.
 */
export function useAddSelectedRowsToDownloadList() {
  const {
    entityId,
    versionNumber,
    fileIdColumnName,
    fileVersionColumnName,
    queryMetadataQueryOptions,
  } = useQueryContext()
  const { downloadCartPageUrl, synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const getEntityQueryOptions = useGetEntityQueryOptions<Table>()
  const selectedRows = useSelectedRowsAtomValue()

  const { mutate, isPending } = useMutation<
    number,
    SynapseClientError,
    DownloadListItem[]
  >({
    mutationFn: items =>
      addFilesAndDatasetsToDownloadList(synapseClient, items),
    onSuccess: numberOfFilesAdded =>
      numberOfFilesAdded > 0
        ? displayFilesWereAddedToDownloadListSuccess(
            downloadCartPageUrl,
            numberOfFilesAdded,
          )
        : displayToast(NO_NEW_FILES_ADDED_MESSAGE, 'warning'),
    onError: error => displayToast(error.reason, 'danger'),
    // Also invalidated on failure, since the requests that succeeded may have added files.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: keyFactory.getDownloadListBaseQueryKey(),
      }),
  })

  const addSelectedRowsToDownloadList = useCallback(async () => {
    let items
    try {
      // The table and its columns decide which file each row holds, so they are loaded if not already cached.
      const [table, queryMetadata] = await Promise.all([
        queryClient.ensureQueryData(
          getEntityQueryOptions(entityId, versionNumber),
        ),
        queryClient.ensureQueryData(queryMetadataQueryOptions),
      ])
      const { columnModels, selectColumns } = queryMetadata.responseBody ?? {}
      items = getDownloadListItems(
        selectedRows,
        selectColumns,
        getDownloadListFileColumns(
          table,
          columnModels,
          fileIdColumnName,
          fileVersionColumnName,
        ),
      )
    } catch (error) {
      displayToast(
        error instanceof SynapseClientError ? error.reason : String(error),
        'danger',
      )
      return
    }
    if (items.length === 0) {
      displayToast(NO_FILES_IN_SELECTED_ROWS_MESSAGE, 'warning')
    } else if (items.length > MAX_DOWNLOAD_LIST_BATCH_SIZE) {
      displayToast(TOO_MANY_SELECTED_ROWS_MESSAGE, 'warning')
    } else {
      mutate(items)
    }
  }, [
    entityId,
    fileIdColumnName,
    fileVersionColumnName,
    getEntityQueryOptions,
    mutate,
    queryClient,
    queryMetadataQueryOptions,
    selectedRows,
    versionNumber,
  ])

  return { addSelectedRowsToDownloadList, isPending }
}
