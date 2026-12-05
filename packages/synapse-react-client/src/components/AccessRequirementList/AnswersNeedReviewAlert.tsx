import { Alert, AlertTitle, Button, SxProps } from '@mui/material'

export type AnswersNeedReviewAlertProps = {
  title: string
  /** Takes the requester to their answers, and brings them back to this step once they continue */
  onReviewAnswers?: () => void
  /** Shown after the instructions */
  note?: string
  sx?: SxProps
}

export const REVIEW_ANSWERS_BUTTON_TEXT = 'Review answers'

/**
 * Tells a requester at a step after the request wizard that the current form no longer accepts their answers, so the
 * request cannot be submitted until they review them.
 */
export function AnswersNeedReviewAlert(props: AnswersNeedReviewAlertProps) {
  const { title, onReviewAnswers, note, sx } = props
  return (
    <Alert
      severity="warning"
      sx={sx}
      action={
        onReviewAnswers && (
          <Button color="inherit" size="small" onClick={onReviewAnswers}>
            {REVIEW_ANSWERS_BUTTON_TEXT}
          </Button>
        )
      }
    >
      <AlertTitle>{title}</AlertTitle>
      Some of your answers no longer fit.{' '}
      {onReviewAnswers
        ? 'Review them before you submit.'
        : 'Review them from your data access request before you submit.'}
      {note && ` ${note}`}
    </Alert>
  )
}
