import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getInvitationEmailEndpoints } from '@/utils/places/SignedTokenPlaceToken'
import {
  MembershipInvitation,
  MembershipRequest,
  PaginatedResultsOfMembershipInvitation,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryClient,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { getNextOffsetPageParam } from './getNextOffsetPageParam'

/** The number of invitations on a page of a team's open invitations */
export const TEAM_INVITATIONS_PAGE_SIZE = 10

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

/**
 * The team's open invitations, a page of {@link TEAM_INVITATIONS_PAGE_SIZE} at a time; a short page is the last one.
 * Only the team's admins may read them: for anyone else the query fails with 403.
 */
export function useGetTeamOpenInvitationsInfinite(
  teamId: string,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResultsOfMembershipInvitation,
      SynapseClientError,
      InfiniteData<PaginatedResultsOfMembershipInvitation>,
      QueryKey,
      number
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResultsOfMembershipInvitation,
    SynapseClientError,
    InfiniteData<PaginatedResultsOfMembershipInvitation>,
    QueryKey,
    number
  >({
    ...options,
    queryKey: keyFactory.getTeamOpenInvitationsQueryKey(teamId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      synapseClient.membershipInvitationServicesClient.getRepoV1TeamIdOpenInvitation(
        { id: teamId, limit: TEAM_INVITATIONS_PAGE_SIZE, offset: pageParam },
      ),
    getNextPageParam: getNextOffsetPageParam(TEAM_INVITATIONS_PAGE_SIZE),
  })
}

/** Invites a user or an email address to a team; the invitation email links to this portal */
export function useCreateMembershipInvitation(
  options?: Partial<
    UseMutationOptions<
      MembershipInvitation,
      SynapseClientError,
      MembershipInvitation
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<
    MembershipInvitation,
    SynapseClientError,
    MembershipInvitation
  >({
    ...options,
    mutationFn: membershipInvitation =>
      synapseClient.membershipInvitationServicesClient.postRepoV1MembershipInvitation(
        { membershipInvitation, ...getInvitationEmailEndpoints() },
      ),
    onSuccess: async (data, variables, ...rest) => {
      await invalidateInvitationQueries(queryClient, keyFactory, data)
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}

/**
 * Sends an open invitation again: creates a copy of it, which emails the invitee, and deletes the original. Resolves to
 * the new invitation.
 */
export function useResendMembershipInvitation(
  options?: Partial<
    UseMutationOptions<
      MembershipInvitation,
      SynapseClientError,
      { membershipInvitation: MembershipInvitation }
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<
    MembershipInvitation,
    SynapseClientError,
    { membershipInvitation: MembershipInvitation }
  >({
    ...options,
    mutationFn: async ({ membershipInvitation }) => {
      const { id, teamId, inviteeId, inviteeEmail, message, expiresOn } =
        membershipInvitation
      // Synapse rejects an invitation with both an invitee and an email address (SWC-4360)
      const copy: MembershipInvitation = {
        teamId,
        message,
        expiresOn,
        ...(inviteeId ? { inviteeId } : { inviteeEmail }),
      }
      const resent =
        await synapseClient.membershipInvitationServicesClient.postRepoV1MembershipInvitation(
          { membershipInvitation: copy, ...getInvitationEmailEndpoints() },
        )
      await synapseClient.membershipInvitationServicesClient.deleteRepoV1MembershipInvitationId(
        { id: id! },
      )
      return resent
    },
    onSuccess: async (data, variables, ...rest) => {
      await invalidateInvitationQueries(queryClient, keyFactory, data)
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}

function invalidateInvitationQueries(
  queryClient: QueryClient,
  keyFactory: KeyFactory,
  invitation: MembershipInvitation,
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: keyFactory.getTeamOpenInvitationsQueryKey(invitation.teamId!),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getAllOpenMembershipInvitationsQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getMembershipStatusQueryKey(
        invitation.teamId!,
        invitation.inviteeId,
      ),
    }),
  ])
}
