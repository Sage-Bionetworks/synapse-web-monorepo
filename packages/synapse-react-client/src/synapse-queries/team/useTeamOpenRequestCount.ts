import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/**
 * The number of open requests to join a team, as Synapse reports it for a page of one request. Only the team's
 * admins may read them: for anyone else the query fails with 403.
 */
export function useGetTeamOpenRequestCount(
  teamId: string,
  options?: Partial<UseQueryOptions<number, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTeamOpenRequestCountQueryKey(teamId),
    queryFn: async () => {
      const { totalNumberOfResults = 0 } =
        await synapseClient.membershipRequestServicesClient.getRepoV1TeamIdOpenRequest(
          { id: teamId, offset: 0, limit: 1 },
        )
      return totalNumberOfResults
    },
  })
}

/** The number of open requests to join any of the teams the signed-in user manages */
export function useGetOpenMembershipRequestCount(
  options?: Partial<UseQueryOptions<number, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getOpenMembershipRequestCountQueryKey(),
    queryFn: async () => {
      const { count = 0 } =
        await synapseClient.membershipRequestServicesClient.getRepoV1MembershipRequestOpenRequestCount()
      return count
    },
  })
}
