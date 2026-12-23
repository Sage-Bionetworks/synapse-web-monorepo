import { allowNotFoundError } from '@/synapse-client/SynapseClientUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Activity } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/**
 * The activity that generated an entity version.
 * @param versionNumber undefined for the current version
 * @returns `null` when no activity generated the version
 */
export function useGetActivityForEntity(
  entityId: string,
  versionNumber?: number,
  options?: Partial<UseQueryOptions<Activity | null, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityActivityQueryKey(entityId, versionNumber),
    queryFn: () =>
      allowNotFoundError(() =>
        versionNumber == null
          ? synapseClient.entityServicesClient.getRepoV1EntityIdGeneratedBy({
              id: entityId,
            })
          : synapseClient.entityServicesClient.getRepoV1EntityIdVersionVersionNumberGeneratedBy(
              { id: entityId, versionNumber },
            ),
      ),
  })
}
