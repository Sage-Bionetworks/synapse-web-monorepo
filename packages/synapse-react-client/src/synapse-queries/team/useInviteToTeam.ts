import {
  getMembershipStatusQueryOptions,
  useAddMemberToTeam,
} from '@/synapse-queries/team/useTeamMembers'
import { useCreateMembershipInvitation } from '@/synapse-queries/team/useTeamRequestsAndInvitations'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { UserGroupHeader } from '@sage-bionetworks/synapse-types'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type Invitee =
  | { kind: 'email'; email: string }
  | { kind: 'user'; header: UserGroupHeader }

/** Identifies an invitee: its email address or its principal ID */
export const getInviteeKey = (invitee: Invitee) =>
  invitee.kind === 'email' ? invitee.email : invitee.header.ownerId

export const getAlreadyInvitedText = (userName: string) =>
  `${userName} already has an open invitation to this team.`

export type InviteToTeamVariables = {
  teamId: string
  invitees: Invitee[]
  message?: string
}

/** Why inviting stopped, and the invitees who still need an invitation */
export class InviteToTeamError extends Error {
  constructor(
    message: string,
    readonly remaining: Invitee[],
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'InviteToTeamError'
  }
}

/** Puts email addresses first, as SynapseWebClient sends them */
const orderInvitees = (invitees: Invitee[]) => [
  ...invitees.filter(invitee => invitee.kind === 'email'),
  ...invitees.filter(invitee => invitee.kind === 'user'),
]

/**
 * Invites email addresses, then Synapse users, to a team, one at a time. A user who is already a member is skipped, and
 * a user who can join without an invitation (they asked to join) is added. Rejects with an {@link InviteToTeamError}
 * at the first invitee that can't be invited; a user who already has an open invitation is reported that way and is
 * not among the remaining invitees.
 */
export function useInviteToTeam(
  options?: Partial<
    UseMutationOptions<void, InviteToTeamError, InviteToTeamVariables>
  >,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()
  const { mutateAsync: createInvitation } = useCreateMembershipInvitation()
  const { mutateAsync: addMember } = useAddMemberToTeam()

  /** Resolves to whether the invitee was handled, or already has an open invitation */
  async function invite(
    teamId: string,
    invitee: Invitee,
    message: string | undefined,
  ): Promise<'handled' | 'alreadyInvited'> {
    if (invitee.kind === 'email') {
      await createInvitation({ teamId, inviteeEmail: invitee.email, message })
      return 'handled'
    }
    const inviteeId = invitee.header.ownerId
    const status = await queryClient.query({
      ...getMembershipStatusQueryOptions(teamId, inviteeId, synapseContext),
      // Earlier invitations in the batch may have changed it
      staleTime: 0,
    })
    if (status.isMember) {
      return 'handled'
    }
    if (status.canJoin) {
      await addMember({ teamId, userId: inviteeId })
    } else if (status.hasOpenInvitation) {
      return 'alreadyInvited'
    } else {
      await createInvitation({ teamId, inviteeId, message })
    }
    return 'handled'
  }

  return useMutation<void, InviteToTeamError, InviteToTeamVariables>({
    ...options,
    mutationFn: async ({ teamId, invitees, message }) => {
      const ordered = orderInvitees(invitees)
      for (const [index, invitee] of ordered.entries()) {
        let outcome: 'handled' | 'alreadyInvited'
        try {
          // oxlint-disable-next-line no-await-in-loop -- sequential, so the first failure stops the rest
          outcome = await invite(teamId, invitee, message)
        } catch (error) {
          // SynapseClientError's message is the server's reason
          throw new InviteToTeamError(
            error instanceof Error ? error.message : String(error),
            ordered.slice(index),
            { cause: error },
          )
        }
        if (outcome === 'alreadyInvited' && invitee.kind === 'user') {
          throw new InviteToTeamError(
            getAlreadyInvitedText(invitee.header.userName),
            ordered.slice(index + 1),
          )
        }
      }
    },
  })
}
