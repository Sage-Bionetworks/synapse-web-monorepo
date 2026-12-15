import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { RestoreWikiVersion } from './RestoreWikiVersion'

export type OldWikiVersionAlertProps = {
  wikiPage: WikiPageReference
  /** The old version on display. */
  version: string
  /** Whether the reader may edit the wiki, and so restore this version. */
  canEdit?: boolean
  /** Called to return to the current version, also once this version has been restored as the current one. */
  onViewCurrent: () => void
}

/**
 * Warns that the wiki page on display is an old version, with a way back to the current one, and for editors a
 * way to restore it.
 */
export function OldWikiVersionAlert(props: OldWikiVersionAlertProps) {
  const { wikiPage, version, canEdit = false, onViewCurrent } = props
  const [versionToRestore, setVersionToRestore] = useState<string>()

  return (
    <Stack spacing={1}>
      <Alert
        severity="warning"
        action={
          <Stack direction="row" spacing={1}>
            {canEdit && (
              <Button
                color="inherit"
                size="small"
                variant="outlined"
                onClick={() => setVersionToRestore(version)}
              >
                Restore
              </Button>
            )}
            <Button color="inherit" size="small" onClick={onViewCurrent}>
              View the current version
            </Button>
          </Stack>
        }
      >
        <Typography variant="body2">
          You are viewing an old version of this page.
        </Typography>
        <Typography variant="body2">Version {version}</Typography>
      </Alert>
      {canEdit && (
        <RestoreWikiVersion
          wikiPage={wikiPage}
          version={versionToRestore}
          onClose={() => setVersionToRestore(undefined)}
          onRestored={onViewCurrent}
        />
      )}
    </Stack>
  )
}

export default OldWikiVersionAlert
