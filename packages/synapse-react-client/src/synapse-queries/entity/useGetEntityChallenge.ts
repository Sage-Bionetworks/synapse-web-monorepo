import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Challenge, SynapseClientError } from '@sage-bionetworks/synapse-client'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/** The challenge associated with a project. A project without a challenge fails with a 404. */
export function useGetEntityChallenge(
  entityId: string,
  options?: Partial<UseQueryOptions<Challenge, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityChallengeQueryKey(entityId),
    queryFn: () =>
      synapseClient.challengeServicesClient.getRepoV1EntityIdChallenge({
        id: entityId,
      }),
  })
}
