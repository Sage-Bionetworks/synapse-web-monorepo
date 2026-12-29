import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useDeleteTeam } from '@/synapse-queries/team/useTeam'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { Alert, Stack, Typography } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'

export const DELETE_TEAM_TITLE = 'Delete Team?'
export const DELETE_TEAM_CONFIRMATION_TEXT =
  'Are you sure you want to delete this Team?'
export const TEAM_DELETED_TEXT = 'Team successfully deleted'

export type DeleteTeamDialogProps = {
  team: Team
  open: boolean
  onClose: () => void
}

/** Confirms and deletes a team, then goes to the signed-in user's teams */
export default function DeleteTeamDialog({
  team,
  open,
  onClose,
}: DeleteTeamDialogProps) {
  const navigate = useNavigate()
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const {
    mutate: deleteTeam,
    isPending,
    error,
    reset,
  } = useDeleteTeam({
    onSuccess: () => {
      displayToast(TEAM_DELETED_TEXT, 'success')
      onClose()
      if (currentUserProfile) {
        void navigate(
          getProfilePlacePath({
            userId: currentUserProfile.ownerId,
            area: 'teams',
          }),
        )
      }
    },
  })

  return (
    <ConfirmationDialog
      open={open}
      title={DELETE_TEAM_TITLE}
      content={
        <Stack sx={{ gap: 2 }}>
          <Typography>{DELETE_TEAM_CONFIRMATION_TEXT}</Typography>
          {error && <Alert severity="error">{error.reason}</Alert>}
        </Stack>
      }
      confirmButtonProps={{
        children: 'Delete',
        color: 'error',
        disabled: isPending,
        loading: isPending,
      }}
      onConfirm={() => deleteTeam({ teamId: team.id! })}
      onCancel={() => {
        reset()
        onClose()
      }}
      maxWidth="sm"
    />
  )
}
