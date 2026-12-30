import SynapseClient, { deleteMemberFromTeam } from '@/synapse-client'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  Count,
  MembershipInvitation as MembershipInvitationGenerated,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  CreateMembershipInvitationRequest,
  CreateMembershipRequestRequest,
  MembershipInvitation,
  MembershipRequest,
  PaginatedResults,
  TeamMember,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-types'
import {
  QueryClient,
  queryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { SynapseQueriesContext } from '../types'
import { getUserGroupHeaderQuery } from '../user'

export function useGetTeamMembers(
  teamId: string | number,
  options?: Partial<
    UseQueryOptions<PaginatedResults<TeamMember>, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTeamMembersQueryKey(String(teamId)),
    queryFn: () => SynapseClient.getTeamMembers(accessToken, teamId, '', 50, 0),
  })
}

export function useGetTeamMemberCount(
  teamId: string,
  options?: Partial<UseQueryOptions<Count, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTeamMemberCountQueryKey(String(teamId)),
    queryFn: () =>
      synapseClient.teamServicesClient.getRepoV1TeamMembersCountId({
        id: teamId,
      }),
  })
}

export function getIsUserMemberOfTeamQuery(
  teamId: string,
  userId: string,
  context: SynapseQueriesContext,
) {
  const { accessToken, keyFactory } = context
  return queryOptions<TeamMember | null, SynapseClientError>({
    queryKey: keyFactory.getIsUserMemberOfTeamQueryKey(teamId, userId),
    queryFn: () =>
      SynapseClient.getIsUserMemberOfTeam(teamId, userId, accessToken),
  })
}

export function useGetIsUserMemberOfTeam(
  teamId: string,
  userId: string,
  options?: Partial<UseQueryOptions<TeamMember | null, SynapseClientError>>,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()

  return useQuery({
    ...options,
    ...getIsUserMemberOfTeamQuery(teamId, userId, {
      ...synapseContext,
      queryClient,
    }),
  })
}

/**
 * Checks if the passed principalId is either the userId or a team that the userId is a member of.
 *
 * @param userId the userId of the current user
 * @param principalId the principalId of the share (either a userId or a teamId)
 * @param context context required to issue the request(s)
 * @returns true if the principalId is either the userId or a team that the userId is a member of. Returns false otherwise.
 */
export function getIsPrincipalIdUserOrMemberOfTeamQuery(
  userId: string,
  principalId: string,
  context: SynapseQueriesContext,
) {
  const { keyFactory, queryClient } = context
  return queryOptions<boolean, SynapseClientError>({
    queryKey: keyFactory.getIsPrincipalIdSelfOrTeamMemberQueryKey(
      principalId,
      userId,
    ),
    queryFn: async () => {
      // Is the principalId the userId?
      if (principalId.trim() === userId.trim()) {
        return true
      }
      // Is the principalId a team ID?
      const principalUserGroupResult = await queryClient.fetchQuery(
        getUserGroupHeaderQuery(principalId, context),
      )
      if (
        !principalUserGroupResult ||
        principalUserGroupResult?.isIndividual === true
      ) {
        return false
      }

      // Is the user a member of the team?
      const teamMembership = await queryClient.fetchQuery(
        getIsUserMemberOfTeamQuery(principalId, userId, context),
      )
      return teamMembership !== null
    },
  })
}

/**
 * Checks if the passed principalId is either the userId or a team that the userId is a member of.
 *
 * @param userId the userId of the current user
 * @param principalId the principalId of the share (either a userId or a teamId)
 * @param options react-query options
 * @returns true if the principalId is either the userId or a team that the userId is a member of. Returns false otherwise.
 */
export function useGetIsPrincipalIdUserOrMemberOfTeam(
  userId: string,
  principalId: string,
  options?: Partial<UseQueryOptions<boolean, SynapseClientError>>,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()

  return useQuery({
    ...options,
    ...getIsPrincipalIdUserOrMemberOfTeamQuery(userId, principalId, {
      ...synapseContext,
      queryClient,
    }),
  })
}

export function useGetMembershipStatus(
  teamId: string,
  userId: string,
  options?: Partial<UseQueryOptions<TeamMembershipStatus, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()

  return useQuery({
    ...options,
    queryKey: keyFactory.getMembershipStatusQueryKey(teamId, userId),
    queryFn: () =>
      SynapseClient.getMembershipStatus(teamId, userId, accessToken),
  })
}

export function useGetAllOpenMembershipInvitations(
  userId: string,
  options?: Partial<
    UseQueryOptions<MembershipInvitation[], SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getAllOpenMembershipInvitationsForUserQueryKey(userId),
    queryFn: () =>
      SynapseClient.getAllOpenMembershipInvitationsForUser(
        userId,
        accessToken!,
      ),
  })
}

export function useInviteUserToTeam(
  options?: Partial<
    UseMutationOptions<
      MembershipInvitation,
      SynapseClientError,
      CreateMembershipInvitationRequest
    >
  >,
) {
  const { accessToken } = useSynapseContext()

  return useMutation<
    MembershipInvitation,
    SynapseClientError,
    CreateMembershipInvitationRequest
  >({
    ...options,
    mutationFn: invitation =>
      SynapseClient.createMembershipInvitation(invitation, accessToken),
  })
}

export type TeamMembershipParam = {
  teamId: string
  userId: string
}

/** Invalidates every query that changes when the user joins the team */
export function invalidateTeamMembershipQueries(
  queryClient: QueryClient,
  keyFactory: KeyFactory,
  { teamId, userId }: TeamMembershipParam,
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: keyFactory.getAllOpenMembershipInvitationsQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getMembershipStatusQueryKey(teamId, userId),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getIsUserMemberOfTeamQueryKey(teamId, userId),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getTeamMembersQueryKey(teamId),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getAllSubmissionTeamsQueryKeys(),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getAllUserTeamsQueryKey(),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getTeamMemberCountQueryKey(teamId),
    }),
    // Adding a user who asked to join accepts their request
    queryClient.invalidateQueries({
      queryKey: keyFactory.getTeamOpenRequestsQueryKey(teamId),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getTeamOpenRequestCountQueryKey(teamId),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getOpenMembershipRequestCountQueryKey(),
    }),
  ])
}

export function useAddMemberToTeam(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, TeamMembershipParam>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, TeamMembershipParam>({
    ...options,
    mutationFn: ({ teamId, userId }) =>
      SynapseClient.addTeamMemberAsAuthenticatedUserOrAdmin(
        teamId,
        userId,
        accessToken!,
      ),
    onSuccess: async (data, variables, ctx, ...rest) => {
      if (options?.onSuccess) {
        options.onSuccess(data, variables, ctx, ...rest)
      }
      await invalidateTeamMembershipQueries(queryClient, keyFactory, variables)
    },
  })
}

export function useRequestToJoinTeam(
  options: Partial<
    UseMutationOptions<
      MembershipRequest,
      SynapseClientError,
      CreateMembershipRequestRequest
    >
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<
    MembershipRequest,
    SynapseClientError,
    CreateMembershipRequestRequest
  >({
    ...options,
    mutationFn: request =>
      SynapseClient.createMembershipRequest(request, accessToken),
    onSuccess: async (data, variables, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getMembershipStatusQueryKey(
          variables.teamId,
          variables.userId,
        ),
      })
      if (options.onSuccess) {
        return options.onSuccess(data, variables, ctx, ...rest)
      }
      return undefined
    },
  })
}

/**
 * Delete an invitation.
 * Note: The client must be an administrator of the Team referenced by the invitation or the invitee to make this request.
 *
 * @see https://rest-docs.synapse.org/rest/DELETE/membershipInvitation/id.html
 */
export function useDeleteMembershipInvitation(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      { membershipInvitation: MembershipInvitationGenerated }
    >
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()

  return useMutation<
    void,
    SynapseClientError,
    { membershipInvitation: MembershipInvitationGenerated }
  >({
    ...options,
    mutationFn: ({ membershipInvitation }) =>
      synapseClient.membershipInvitationServicesClient.deleteRepoV1MembershipInvitationId(
        { id: membershipInvitation.id! },
      ),
    onSuccess: async (data, variables, ctx, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllOpenMembershipInvitationsQueryKey(),
        }),
        // MembershipStatus includes `hasOpenInvitation`, which may change after deleting an invitation
        queryClient.invalidateQueries({
          queryKey: keyFactory.getMembershipStatusQueryKey(
            variables.membershipInvitation.teamId!,
            variables.membershipInvitation.inviteeId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamOpenInvitationsQueryKey(
            variables.membershipInvitation.teamId!,
          ),
        }),
      ])
      if (options?.onSuccess) {
        await options.onSuccess(data, variables, ctx, ...rest)
      }
    },
  })
}

export function useDeleteTeamMembership(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, TeamMembershipParam>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, TeamMembershipParam>({
    ...options,
    mutationFn: variables =>
      deleteMemberFromTeam(variables.teamId, variables.userId, accessToken),
    onSuccess: async (data, variables, ctx, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getIsUserMemberOfTeamQueryKey(
            variables.teamId,
            variables.userId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getMembershipStatusQueryKey(
            variables.teamId,
            variables.userId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamMembersQueryKey(variables.teamId),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamMemberCountQueryKey(variables.teamId),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllUserTeamsQueryKey(),
        }),
        // Synapse keeps a team's managers in its ACL, so removing one changes it
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamAclQueryKey(variables.teamId),
        }),
      ])
      if (options?.onSuccess) {
        await options.onSuccess(data, variables, ctx, ...rest)
      }
    },
  })
}
