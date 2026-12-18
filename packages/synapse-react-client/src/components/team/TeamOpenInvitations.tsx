import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserBadge } from '@/components/UserCard/UserBadge'
import {
  useGetTeamOpenInvitationsInfinite,
  useResendMembershipInvitation,
} from '@/synapse-queries/team/useTeamRequestsAndInvitations'
import { useDeleteMembershipInvitation } from '@/synapse-queries/team/useTeamMembers'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { Avatar, Box, Button, Stack, Typography } from '@mui/material'
import { MembershipInvitation } from '@sage-bionetworks/synapse-client'
import { partition } from 'lodash-es'
import PendingTeamItemRow from './PendingTeamItemRow'

export const PENDING_INVITATIONS_TITLE = 'Pending Invitations'
export const RESEND_INVITATION_TEXT = 'Resend Invitation'
export const CANCEL_INVITATION_TEXT = 'Cancel Invitation'
export const MORE_INVITATIONS_TEXT = 'More'
export const INVITATION_RESENT_TEXT = 'Invitation resent'
export const INVITATION_REMOVED_TEXT = 'Invitation removed'

export type TeamOpenInvitationsProps = {
  teamId: string
}

function Invitee({ invitation }: { invitation: MembershipInvitation }) {
  if (invitation.inviteeId) {
    return (
      <UserBadge
        userId={invitation.inviteeId}
        withAvatar
        link={getProfilePlacePath({ userId: invitation.inviteeId })}
      />
    )
  }
  const email = invitation.inviteeEmail ?? ''
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
      <Avatar variant="square" sx={{ width: 24, height: 24, fontSize: 14 }}>
        {email.charAt(0).toUpperCase()}
      </Avatar>
      <Typography variant="body1" sx={{ overflowWrap: 'anywhere' }}>
        {email}
      </Typography>
    </Stack>
  )
}

function OpenInvitationRow({
  invitation,
}: {
  invitation: MembershipInvitation
}) {
  const { mutate: resend, isPending: isResending } =
    useResendMembershipInvitation({
      onSuccess: () => displayToast(INVITATION_RESENT_TEXT, 'success'),
      onError: error => displayToast(error.reason, 'danger'),
    })
  const { mutate: cancel, isPending: isCancelling } =
    useDeleteMembershipInvitation({
      onSuccess: () => displayToast(INVITATION_REMOVED_TEXT, 'success'),
      onError: error => displayToast(error.reason, 'danger'),
    })
  const isPending = isResending || isCancelling
  return (
    <PendingTeamItemRow
      who={<Invitee invitation={invitation} />}
      message={invitation.message}
      createdOn={invitation.createdOn}
      actions={
        <>
          <Button
            variant="contained"
            disabled={isPending}
            onClick={() => resend({ membershipInvitation: invitation })}
          >
            {RESEND_INVITATION_TEXT}
          </Button>
          <Button
            variant="outlined"
            disabled={isPending}
            onClick={() => cancel({ membershipInvitation: invitation })}
          >
            {CANCEL_INVITATION_TEXT}
          </Button>
        </>
      }
    />
  )
}

/** A team manager's list of the team's open invitations, users before email addresses on each page; renders nothing when there are none */
export default function TeamOpenInvitations({
  teamId,
}: TeamOpenInvitationsProps) {
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useGetTeamOpenInvitationsInfinite(teamId)
  const invitations =
    data?.pages.flatMap(page => {
      const [userInvitations, emailInvitations] = partition(
        page.results ?? [],
        invitation => invitation.inviteeId,
      )
      return [...userInvitations, ...emailInvitations]
    }) ?? []
  if (invitations.length === 0) {
    return null
  }
  return (
    <Box component="section">
      <Typography variant="headline3" component="h3">
        {PENDING_INVITATIONS_TITLE}
      </Typography>
      {invitations.map(invitation => (
        <OpenInvitationRow key={invitation.id} invitation={invitation} />
      ))}
      {hasNextPage && (
        <Button
          variant="outlined"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {MORE_INVITATIONS_TEXT}
        </Button>
      )}
    </Box>
  )
}
