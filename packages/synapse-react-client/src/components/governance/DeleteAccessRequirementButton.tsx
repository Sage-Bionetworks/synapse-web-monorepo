import ConfirmationDialog from '@/components/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useDeleteAccessRequirement } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { Alert, Button } from '@mui/material'
import { useState } from 'react'

export const DELETE_AR_BUTTON_TEXT = 'Delete Access Requirement'
export const DELETE_AR_FIRST_CONFIRM_TEXT = 'Are you sure?'
export const DELETE_AR_CONFIRM_TEXT =
  'Are you absolutely sure? This deletes the Access Requirement and all Approvals that are currently associated with this Access Requirement.'
export const DELETE_AR_SUCCESS_TEXT = 'Successfully deleted access requirement'

type DeleteStep = 'confirm' | 'confirmAgain'

export type DeleteAccessRequirementButtonProps = {
  accessRequirementId: string
}

/** Deletes an access requirement after the user confirms twice, as deleting it also deletes its approvals */
export default function DeleteAccessRequirementButton({
  accessRequirementId,
}: DeleteAccessRequirementButtonProps) {
  const [step, setStep] = useState<DeleteStep | null>(null)
  const {
    mutate: deleteAccessRequirement,
    isPending,
    error,
    reset,
  } = useDeleteAccessRequirement({
    onSuccess: () => {
      setStep(null)
      displayToast(DELETE_AR_SUCCESS_TEXT, 'success')
    },
  })
  const close = () => {
    setStep(null)
    reset()
  }
  return (
    <>
      <Button
        variant="outlined"
        color="error"
        onClick={() => setStep('confirm')}
      >
        {DELETE_AR_BUTTON_TEXT}
      </Button>
      <ConfirmationDialog
        open={step !== null}
        title={DELETE_AR_BUTTON_TEXT}
        content={
          <>
            {step === 'confirmAgain'
              ? DELETE_AR_CONFIRM_TEXT
              : DELETE_AR_FIRST_CONFIRM_TEXT}
            {error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {error.reason}
              </Alert>
            )}
          </>
        }
        onCancel={close}
        confirmButtonProps={{
          children: 'Delete',
          color: 'error',
          disabled: isPending,
        }}
        onConfirm={() => {
          if (step === 'confirm') {
            setStep('confirmAgain')
          } else {
            deleteAccessRequirement(accessRequirementId)
          }
        }}
      />
    </>
  )
}
