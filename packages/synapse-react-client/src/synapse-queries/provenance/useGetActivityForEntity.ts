import { allowNotFoundError } from '@/synapse-client/SynapseClientUtils'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Activity, SynapseClient } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { queryOptions, useQuery, UseQueryOptions } from '@tanstack/react-query'

/**
 * The query of the activity that generated an entity version, for {@link useGetActivityForEntity} and for those that
 * fetch it through the query client; its data is `null` when no activity generated the version
 * @param versionNumber undefined for the current version
 */
export function getActivityForEntityQueryOptions(
  synapseClient: SynapseClient,
  keyFactory: KeyFactory,
  entityId: string,
  versionNumber?: number,
) {
  return queryOptions<Activity | null, SynapseClientError>({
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
    ...getActivityForEntityQueryOptions(
      synapseClient,
      keyFactory,
      entityId,
      versionNumber,
    ),
  })
}
