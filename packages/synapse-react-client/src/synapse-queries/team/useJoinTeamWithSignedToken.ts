import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getTeamMemberEmailEndpoints } from '@/utils/places/SignedTokenPlaceToken'
import {
  JoinTeamSignedToken,
  ResponseMessage,
  SynapseClient,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import { createAnonymousSynapseClient } from './createAnonymousSynapseClient'
import { invalidateTeamMembershipQueries } from './useTeamMembers'

/** What following a JoinTeamSignedToken link did */
export type JoinTeamWithSignedTokenResult =
  | { joined: ResponseMessage }
  /** The team has access requirements, which the user must meet on the team's page; nothing was changed */
  | { needsRequirements: true }

async function joinWith(
  client: SynapseClient,
  token: JoinTeamSignedToken,
): Promise<JoinTeamWithSignedTokenResult> {
  // As in SynapseWebClient, a team with any access requirement is joined from its page, where the user can meet them
  const accessRequirements =
    await client.accessRequirementServicesClient.getRepoV1TeamIdAccessRequirement(
      { id: token.teamId!, limit: 1, offset: 0 },
    )
  if ((accessRequirements.results?.length ?? 0) > 0) {
    return { needsRequirements: true }
  }
  const joined = await client.teamServicesClient.putRepoV1TeamMember({
    joinTeamSignedToken: token,
    ...getTeamMemberEmailEndpoints(),
  })
  return { joined }
}

/**
 * Joins with the session's client, and once more without the session when Synapse rejects it (401), e.g. because it
 * expired. The token authorizes the join on its own, so the user is never signed out.
 */
async function joinWithSessionOrAnonymously(
  sessionClient: SynapseClient,
  token: JoinTeamSignedToken,
): Promise<JoinTeamWithSignedTokenResult> {
  try {
    return await joinWith(sessionClient, token)
  } catch (error) {
    if (error instanceof SynapseClientError && error.status === 401) {
      return joinWith(createAnonymousSynapseClient(), token)
    }
    throw error
  }
}

/** Adds the user a JoinTeamSignedToken names to its team, as the token's email link asks */
export function useJoinTeamWithSignedToken(
  options?: Partial<
    UseMutationOptions<
      JoinTeamWithSignedTokenResult,
      SynapseClientError,
      JoinTeamSignedToken
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<
    JoinTeamWithSignedTokenResult,
    SynapseClientError,
    JoinTeamSignedToken
  >({
    ...options,
    mutationFn: token => joinWithSessionOrAnonymously(synapseClient, token),
    onSuccess: async (data, token, ...rest) => {
      if ('joined' in data) {
        await invalidateTeamMembershipQueries(queryClient, keyFactory, {
          teamId: token.teamId!,
          userId: token.memberId!,
        })
      }
      await options?.onSuccess?.(data, token, ...rest)
    },
  })
}
