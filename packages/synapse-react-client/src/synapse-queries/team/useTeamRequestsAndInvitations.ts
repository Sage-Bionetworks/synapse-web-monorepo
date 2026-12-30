import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  MembershipRequest,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

/** The most open requests to join a team that are shown, as in SynapseWebClient */
export const TEAM_OPEN_REQUESTS_LIMIT = 300

/**
 * The team's open requests to join, up to {@link TEAM_OPEN_REQUESTS_LIMIT}. Only the team's admins may read them: for
 * anyone else the query fails with 403.
 */
export function useGetTeamOpenRequests(
  teamId: string,
  options?: Partial<UseQueryOptions<MembershipRequest[], SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTeamOpenRequestsQueryKey(teamId),
    queryFn: async () => {
      const page =
        await synapseClient.membershipRequestServicesClient.getRepoV1TeamIdOpenRequest(
          { id: teamId, limit: TEAM_OPEN_REQUESTS_LIMIT, offset: 0 },
        )
      return page.results ?? []
    },
  })
}

/** Deletes (denies) a request to join a team */
export function useDeleteMembershipRequest(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      { membershipRequest: MembershipRequest }
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<
    void,
    SynapseClientError,
    { membershipRequest: MembershipRequest }
  >({
    ...options,
    mutationFn: ({ membershipRequest }) =>
      synapseClient.membershipRequestServicesClient.deleteRepoV1MembershipRequestId(
        { id: membershipRequest.id! },
      ),
    onSuccess: async (data, variables, ...rest) => {
      const { teamId, userId } = variables.membershipRequest
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamOpenRequestsQueryKey(teamId!),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamOpenRequestCountQueryKey(teamId!),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getOpenMembershipRequestCountQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getMembershipStatusQueryKey(teamId!, userId),
        }),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
