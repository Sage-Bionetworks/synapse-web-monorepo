import { useAddMemberToTeam } from '@/synapse-queries/team/useTeamMembers'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import {
  MembershipInvitation,
  MembershipInvtnSignedToken,
} from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { useMutation, UseMutationOptions } from '@tanstack/react-query'

export const JOINED_TEAM_TEXT = 'Successfully joined the team.'

export const getInvitationEmailMismatchText = (email: string) =>
  `This invitation was sent to an email address not associated to the current user. "${email}" Please add this email to your Synapse account by clicking "Edit Profile", or log in with the correct Synapse account before accepting the invitation.`

export type AcceptEmailInvitationVariables = {
  token: MembershipInvtnSignedToken
  /** The signed-in user, who accepts the invitation; undefined to only read it */
  myId: string | undefined
}

/** Where the signed-in invitee goes next, and what they are told first */
export type AcceptEmailInvitationOutcome = {
  path: string
  toast?: { text: string; variant: 'success' | 'danger' }
}

export type AcceptEmailInvitationResult = {
  invitation: MembershipInvitation
  /** Undefined when no user is signed in */
  outcome?: AcceptEmailInvitationOutcome
}

/**
 * Reads the invitation an email links to and, for a signed-in user, accepts it: their own invitation is joined from
 * their teams (through the team's access requirements); an invitation to an email address of theirs is bound to them
 * and the team joined.
 */
export function useAcceptEmailInvitation(
  options?: Partial<
    UseMutationOptions<
      AcceptEmailInvitationResult,
      SynapseClientError,
      AcceptEmailInvitationVariables
    >
  >,
) {
  const { synapseClient } = useSynapseContext()
  const invitationClient = synapseClient.membershipInvitationServicesClient
  const { mutateAsync: addMemberToTeam } = useAddMemberToTeam()

  const accept = async (
    invitation: MembershipInvitation,
    myId: string,
  ): Promise<AcceptEmailInvitationOutcome> => {
    const myTeamsPath = getProfilePlacePath({ userId: myId, area: 'teams' })
    if (invitation.inviteeId === myId) {
      return { path: myTeamsPath }
    }
    let inviteeVerificationSignedToken
    try {
      inviteeVerificationSignedToken =
        await invitationClient.getRepoV1MembershipInvitationIdInviteeVerificationSignedToken(
          { id: invitation.id! },
        )
    } catch (error) {
      // The invitation went to an email address the user hasn't added to their account
      if (error instanceof SynapseClientError && error.status === 403) {
        return {
          path: getProfilePlacePath({ userId: myId, area: 'profile' }),
          toast: {
            text: getInvitationEmailMismatchText(invitation.inviteeEmail ?? ''),
            variant: 'danger',
          },
        }
      }
      throw error
    }
    await invitationClient.putRepoV1MembershipInvitationIdInviteeId({
      id: invitation.id!,
      inviteeVerificationSignedToken,
    })
    try {
      await addMemberToTeam({ teamId: invitation.teamId!, userId: myId })
    } catch {
      // The invitation is now the user's own, so they can join from their teams, e.g. after meeting requirements
      return { path: myTeamsPath }
    }
    return {
      path: getPlacePath('Team', invitation.teamId!),
      toast: { text: JOINED_TEAM_TEXT, variant: 'success' },
    }
  }

  return useMutation({
    ...options,
    mutationFn: async ({ token, myId }) => {
      const invitation =
        await invitationClient.postRepoV1MembershipInvitationId({
          id: token.membershipInvitationId!,
          membershipInvtnSignedToken: token,
        })
      return {
        invitation,
        outcome: myId ? await accept(invitation, myId) : undefined,
      }
    },
  })
}
