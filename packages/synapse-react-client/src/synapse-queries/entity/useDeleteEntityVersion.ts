import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { matchQuery } from '@tanstack/query-core'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type DeleteEntityVersionVariables = {
  entityId: string
  versionNumber: number
}

/** Deletes one version of an entity and refreshes the entity's queries, including its versions and bundles. */
export function useDeleteEntityVersion(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, DeleteEntityVersionVariables>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, DeleteEntityVersionVariables>({
    ...options,
    mutationFn: ({ entityId, versionNumber }) =>
      synapseClient.entityServicesClient.deleteRepoV1EntityIdVersionVersionNumber(
        { id: entityId, versionNumber },
      ),
    onSuccess: async (data, variables, ...rest) => {
      const { entityId, versionNumber } = variables
      // Version keys hold the number as the caller passed it, a number or a string
      const deletedVersionKeys = [versionNumber, String(versionNumber)].map(
        version => keyFactory.getEntityVersionQueryKey(entityId, version),
      )
      // Table query results are keyed by the unversioned entity, though their SQL may name the deleted version
      const tableQueryResultsKey =
        keyFactory.getEntityTableQueryResultsKey(entityId)
      const keysNotRefetched = [...deletedVersionKeys, tableQueryResultsKey]
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getEntityQueryKey(entityId),
          predicate: query =>
            !keysNotRefetched.some(queryKey => matchQuery({ queryKey }, query)),
        }),
        // A page showing the deleted version leaves it, so refetching it would only fail
        ...keysNotRefetched.map(queryKey =>
          queryClient.invalidateQueries({ queryKey, refetchType: 'none' }),
        ),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
