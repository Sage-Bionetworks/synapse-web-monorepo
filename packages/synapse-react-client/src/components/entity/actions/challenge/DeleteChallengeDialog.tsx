import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useDeleteChallenge } from '@/synapse-queries/challenge/useChallengeMutations'
import { Stack, Typography } from '@mui/material'

export const CONFIRM_DELETE_CHALLENGE_TITLE = 'Confirm Deletion'
export const CONFIRM_DELETE_CHALLENGE_MESSAGE =
  'Are you sure you want to delete the challenge associated with this project?'
export const DELETE_CHALLENGE_BUTTON_TEXT = 'Delete'
export const CHALLENGE_DELETED_MESSAGE =
  'The challenge was successfully deleted.'

export type DeleteChallengeDialogProps = {
  open: boolean
  onClose: () => void
  /** The project the challenge belongs to */
  projectId: string
  challengeId: string
  onEntityUpdated?: (entityId: string) => void
}

/**
 * Confirms, then removes, the challenge associated with a project.
 */
export default function DeleteChallengeDialog(
  props: DeleteChallengeDialogProps,
) {
  const { open, onClose, projectId, challengeId, onEntityUpdated } = props
  const {
    mutate: deleteChallenge,
    isPending,
    error,
    reset,
  } = useDeleteChallenge()

  function resetAndClose() {
    reset()
    onClose()
  }

  // A sent request cannot be withdrawn, so the dialog stays open until it settles
  function cancel() {
    if (!isPending) {
      resetAndClose()
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      title={CONFIRM_DELETE_CHALLENGE_TITLE}
      hasCloseButton={false}
      onCancel={cancel}
      onConfirm={() =>
        deleteChallenge(
          { challengeId, projectId },
          {
            onSuccess: () => {
              resetAndClose()
              displayToast(CHALLENGE_DELETED_MESSAGE, 'info')
              onEntityUpdated?.(projectId)
            },
          },
        )
      }
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{
        children: DELETE_CHALLENGE_BUTTON_TEXT,
        color: 'error',
        loading: isPending,
      }}
      content={
        <Stack spacing={2}>
          <Typography variant="body1">
            {CONFIRM_DELETE_CHALLENGE_MESSAGE}
          </Typography>
          {error && <ErrorBanner error={error} />}
        </Stack>
      }
    />
  )
}
