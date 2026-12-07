import useMergeGridWithTable from './useMergeGridWithTable'
import {
  EntityType,
  SynapseClientError,
  SynchronizeGridResponse,
  SyncType,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import {
  hasImportableChanges,
  isPullSupported,
} from '@/components/DataGrid/utils/gridSourceStatus'
import {
  getGridSourceStatusQuery,
  useSynchronizeGridSession,
} from '@/synapse-queries/grid/useGridSession'
import { useSynapseContext } from '@/utils/context/SynapseContext'

export type MergeGridWithSource = {
  /** The ID of the grid session to merge with the source entity. */
  gridSessionId: string
  /** The ID of the source entity to merge with. This is only used for client-side logic. */
  sourceEntityId?: string
  /** The type of the source entity. This is only used for client-side logic. */
  sourceEntityType?: EntityType
  /** The type of synchronization to perform. Only valid for types supported by the Synchronize service. */
  syncType?: SyncType
}

export type MergeGridResult =
  | { type: 'synchronize'; data: SynchronizeGridResponse }
  | {
      type: 'tableUpdateTransaction'
      data: TableUpdateTransactionResponse
    }

/**
 * The merge was refused because the source has changes that the grid has not imported. The user
 * must import them (PULL) before their own changes can be applied.
 */
export class GridSourceOutdatedError extends Error {
  constructor() {
    super(
      'The source has changes that must be imported before your changes can be applied.',
    )
    this.name = 'GridSourceOutdatedError'
  }
}

/**
 * Single entrypoint to handle merging grid edits with source Synapse data.
 * Calls the appropriate mutation based on entity type:
 * - EntityView/RecordSet -> useSynchronizeGridSession
 * - TableEntity -> useMergeGridWithTable
 *
 * Before applying a RecordSet-sourced session's changes (PULL_PUSH), re-reads the source status,
 * and fails with a {@link GridSourceOutdatedError} instead if the source has changes to import.
 *
 * Returns a query mutation that handles synchronization.
 */
export default function useMergeGridWithSource(
  options?: Omit<
    UseMutationOptions<
      MergeGridResult,
      SynapseClientError | GridSourceOutdatedError,
      MergeGridWithSource
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient()
  const synapseContext = useSynapseContext()
  // SynchronizeGridSession is the best option, but not all types are supported.
  // As support for other types is added, the other hooks should be replaced.
  const syncGridWithSource = useSynchronizeGridSession()
  const mergeGridWithTable = useMergeGridWithTable()

  return useMutation<
    MergeGridResult,
    SynapseClientError | GridSourceOutdatedError,
    MergeGridWithSource
  >({
    ...options,
    mutationFn: async variables => {
      const { gridSessionId, sourceEntityId, sourceEntityType, syncType } =
        variables
      const isEntityView = sourceEntityType === EntityType.entityview
      const isRecordSet = sourceEntityType === EntityType.recordset

      if (isPullSupported(sourceEntityType) && syncType === 'PULL_PUSH') {
        // A PULL_PUSH also imports the source's changes, unreviewed, so re-check rather than trust
        // the status the user last saw. query() rejects if the status can't be read, so nothing
        // is pushed unchecked. The source can still change between this check and the push; the
        // Synchronize service has no precondition that would refuse it.
        const sourceStatus = await queryClient.query({
          ...getGridSourceStatusQuery(gridSessionId, synapseContext),
          staleTime: 0,
        })
        if (hasImportableChanges(sourceStatus)) {
          throw new GridSourceOutdatedError()
        }
      }

      if (isEntityView || isRecordSet) {
        const data = await syncGridWithSource.mutateAsync({
          gridSessionId,
          syncType,
        })
        return { type: 'synchronize', data }
      } else {
        const data = await mergeGridWithTable.mutateAsync({
          gridSessionId,
          sourceEntityId: sourceEntityId!,
        })
        return { type: 'tableUpdateTransaction', data }
      }
    },
  })
}
