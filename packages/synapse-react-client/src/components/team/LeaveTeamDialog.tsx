import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useDeleteTeamMembership } from '@/synapse-queries/team/useTeamMembers'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { Alert, Stack, Typography } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'

export const LEAVE_TEAM_TITLE = 'Leave Team'
export const LEAVE_TEAM_CONFIRMATION_TEXT =
  'You will lose access to resources shared with the team. Are you sure?'
export const TEAM_LEFT_TEXT = 'Successfully left team'

export type LeaveTeamDialogProps = {
  team: Team
  open: boolean
  onClose: () => void
}

/** Confirms and removes the signed-in user from a team */
export default function LeaveTeamDialog({
  team,
  open,
  onClose,
}: LeaveTeamDialogProps) {
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const {
    mutate: leaveTeam,
    isPending,
    error,
    reset,
  } = useDeleteTeamMembership({
    onSuccess: () => {
      displayToast(TEAM_LEFT_TEXT, 'success')
      onClose()
    },
  })

  return (
    <ConfirmationDialog
      open={open}
      title={LEAVE_TEAM_TITLE}
      content={
        <Stack sx={{ gap: 2 }}>
          <Typography>{LEAVE_TEAM_CONFIRMATION_TEXT}</Typography>
          {error && <Alert severity="error">{error.reason}</Alert>}
        </Stack>
      }
      confirmButtonProps={{
        children: 'OK',
        disabled: isPending || !currentUserProfile,
        loading: isPending,
      }}
      onConfirm={() =>
        leaveTeam({ teamId: team.id!, userId: currentUserProfile!.ownerId })
      }
      onCancel={() => {
        reset()
        onClose()
      }}
      maxWidth="sm"
    />
  )
}
