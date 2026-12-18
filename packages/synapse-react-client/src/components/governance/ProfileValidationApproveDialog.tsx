import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useUpdateVerificationSubmission } from '@/synapse-queries/verificationSubmission/useVerificationSubmission'
import { Stack, TextField } from '@mui/material'
import { VerificationStateEnum } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const APPROVE_PROFILE_VALIDATION_TITLE =
  'Are you sure you want to Approve this User Profile Validation Submission?'
export const ACT_NOTES_LABEL = 'ACT notes (optional)'
export const SUBMISSION_STATE_UPDATED_TEXT =
  'Submission state has been updated.'

export type ProfileValidationApproveDialogProps = {
  verificationSubmissionId: string
  open: boolean
  onClose: () => void
}

/** Asks an ACT member for optional notes, then approves a profile validation submission */
export default function ProfileValidationApproveDialog({
  verificationSubmissionId,
  open,
  onClose,
}: ProfileValidationApproveDialogProps) {
  const [notes, setNotes] = useState('')
  const { mutate, isPending, error, reset } = useUpdateVerificationSubmission({
    onSuccess: () => {
      displayToast(SUBMISSION_STATE_UPDATED_TEXT, 'success')
      close()
    },
  })

  // The dialog stays mounted in its row, so a reopened dialog must not show the last draft or failure
  function close() {
    setNotes('')
    reset()
    onClose()
  }

  return (
    <ConfirmationDialog
      open={open}
      title={APPROVE_PROFILE_VALIDATION_TITLE}
      onCancel={close}
      onConfirm={() =>
        mutate({
          id: verificationSubmissionId,
          verificationState: {
            state: VerificationStateEnum.APPROVED,
            notes,
          },
        })
      }
      confirmButtonProps={{ disabled: isPending }}
      content={
        <Stack sx={{ gap: 2 }}>
          <TextField
            label={ACT_NOTES_LABEL}
            fullWidth
            multiline
            minRows={3}
            value={notes}
            onChange={event => setNotes(event.target.value)}
          />
          {error && <ErrorBanner error={error} />}
        </Stack>
      }
    />
  )
}
