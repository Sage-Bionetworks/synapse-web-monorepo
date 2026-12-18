import { Button, ButtonProps } from '@mui/material'
import { VerificationStateEnum } from '@sage-bionetworks/synapse-client'
import { APPROVE_TEXT, REJECT_TEXT, SUSPEND_TEXT } from './governanceTexts'

export type ProfileValidationReviewActionsProps = {
  state: VerificationStateEnum | undefined
  onApprove: () => void
  /** Opens the reject dialog, which rejects a submitted validation or suspends an approved one */
  onReject: () => void
  size?: ButtonProps['size']
}

/** The review actions an ACT member may take on a profile validation submission in its current state */
export default function ProfileValidationReviewActions({
  state,
  onApprove,
  onReject,
  size,
}: ProfileValidationReviewActionsProps) {
  switch (state) {
    case VerificationStateEnum.SUBMITTED:
      return (
        <>
          <Button
            size={size}
            variant="contained"
            color="success"
            onClick={onApprove}
          >
            {APPROVE_TEXT}
          </Button>
          <Button
            size={size}
            variant="contained"
            color="error"
            onClick={onReject}
          >
            {REJECT_TEXT}
          </Button>
        </>
      )
    case VerificationStateEnum.APPROVED:
      return (
        <Button
          size={size}
          variant="contained"
          color="error"
          onClick={onReject}
        >
          {SUSPEND_TEXT}
        </Button>
      )
    default:
      return null
  }
}
