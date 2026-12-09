import { Alert, AlertTitle, Button, SxProps } from '@mui/material'

export const CURRENT_FORM_UNAVAILABLE_TITLE =
  'We could not check your answers against the current form.'

export type CurrentFormUnavailableAlertProps = {
  /** Runs the action that found the form unavailable again */
  onRetry: () => void
  disabled?: boolean
  sx?: SxProps
}

/**
 * Shown when a request is not submitted because the form its access requirement uses now could not be loaded. The
 * requester's answers are kept.
 */
export function CurrentFormUnavailableAlert(
  props: CurrentFormUnavailableAlertProps,
) {
  const { onRetry, disabled, sx } = props
  return (
    <Alert
      severity="error"
      sx={sx}
      action={
        <Button color="inherit" disabled={disabled} onClick={onRetry}>
          Retry
        </Button>
      }
    >
      <AlertTitle>{CURRENT_FORM_UNAVAILABLE_TITLE}</AlertTitle>
      Your answers are kept, and nothing was submitted.
    </Alert>
  )
}
