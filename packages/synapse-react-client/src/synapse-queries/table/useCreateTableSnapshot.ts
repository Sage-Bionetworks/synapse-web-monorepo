import { invalidateAllQueriesForEntity } from '@/synapse-queries/QueryFilterUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  SnapshotRequest,
  SnapshotResponse,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type CreateTableSnapshotVariables = {
  entityId: string
  snapshotRequest: SnapshotRequest
}

/**
 * Creates a snapshot (a new immutable version) of a TableEntity. Views and datasets are snapshotted with a table
 * update transaction instead; see `useTableUpdateTransaction`.
 */
export function useCreateTableSnapshot(
  options?: Partial<
    UseMutationOptions<
      SnapshotResponse,
      SynapseClientError,
      CreateTableSnapshotVariables
    >
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    SnapshotResponse,
    SynapseClientError,
    CreateTableSnapshotVariables
  >({
    ...options,
    mutationFn: ({ entityId, snapshotRequest }) =>
      synapseClient.tableServicesClient.postRepoV1EntityIdTableSnapshot({
        id: entityId,
        snapshotRequest,
      }),
    onSuccess: async (response, variables, ...rest) => {
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        variables.entityId,
      )
      await options?.onSuccess?.(response, variables, ...rest)
    },
  })
}
