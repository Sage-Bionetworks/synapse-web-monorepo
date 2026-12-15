import { Alert, Button, Typography } from '@mui/material'

export type OldWikiVersionAlertProps = {
  /** The old version on display. */
  version: string
  onViewCurrent: () => void
}

/**
 * Warns that the wiki page on display is an old version, with a way back to the current one.
 */
export function OldWikiVersionAlert(props: OldWikiVersionAlertProps) {
  const { version, onViewCurrent } = props
  return (
    <Alert
      severity="warning"
      action={
        <Button color="inherit" size="small" onClick={onViewCurrent}>
          View the current version
        </Button>
      }
    >
      <Typography variant="body2">
        You are viewing an old version of this page.
      </Typography>
      <Typography variant="body2">Version {version}</Typography>
    </Alert>
  )
}

export default OldWikiVersionAlert
