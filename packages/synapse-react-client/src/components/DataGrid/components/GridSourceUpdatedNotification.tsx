import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { GridSourceSyncPrompt } from '@/components/DataGrid/utils/gridSourceStatus'
import { Alert, Button, Snackbar, Typography } from '@mui/material'
import { GridSourceStatusChangesEnum } from '@sage-bionetworks/synapse-client'

/** Label for the action that imports source changes into the grid without applying the user's own changes. */
export const IMPORT_LATEST_CHANGES_TEXT = 'Import latest changes'
export const SOURCE_UPDATED_TITLE = 'Changes Available'

type SourceChangeKind = 'schema' | 'data' | 'unverified'

const SOURCE_CHANGE_KINDS: Record<
  GridSourceStatusChangesEnum,
  SourceChangeKind
> = {
  JSON_SCHEMA: 'schema',
  DATA: 'data',
  // Both change which rows a PULL loads, so to the user they are changes to the data
  CSV_DESCRIPTOR: 'data',
  UPSERT_KEY: 'data',
  BASELINE_MISSING: 'unverified',
  NO_BASELINE: 'unverified',
}

/** Summarizes, in one sentence, how the source has changed since the grid last imported it. */
export function describeSourceChanges(
  changes: GridSourceStatusChangesEnum[],
): string {
  const kinds = new Set(changes.map(change => SOURCE_CHANGE_KINDS[change]))
  if (kinds.has('schema') && kinds.has('data')) {
    return 'The data model and the data have changed.'
  }
  if (kinds.has('schema')) {
    return 'The data model has changed.'
  }
  if (kinds.has('data')) {
    return 'The data has changed.'
  }
  return 'The source may have changed since this session last imported it.'
}

export type GridSourceUpdatedNotificationProps = {
  prompt: GridSourceSyncPrompt
  changes: GridSourceStatusChangesEnum[]
  isPending: boolean
  onImport: () => void
  /** Called when the user declines the dialog, which leaves the banner in its place */
  onDismiss: () => void
}

/**
 * Prompts the user to import changes made to a grid session's source. Opens as a dialog, and is
 * replaced by a persistent banner in the lower right of the nearest positioned ancestor once the
 * user declines.
 */
export default function GridSourceUpdatedNotification(
  props: GridSourceUpdatedNotificationProps,
) {
  const { prompt, changes, isPending, onImport, onDismiss } = props
  const summary = describeSourceChanges(changes)

  return (
    <>
      <ConfirmationDialog
        open={prompt === 'dialog'}
        maxWidth="xs"
        title={SOURCE_UPDATED_TITLE}
        content={
          <Typography variant="body1">
            {summary} Click <strong>{IMPORT_LATEST_CHANGES_TEXT}</strong> to
            apply the latest changes. Importing will pull in the latest schema
            and data. Any unsaved edits you&apos;ve made will be preserved, but
            columns and other content may change. Note: You won&apos;t be able
            to submit your changes or apply them to your files or records before
            importing changes.
          </Typography>
        }
        confirmButtonProps={{
          children: IMPORT_LATEST_CHANGES_TEXT,
          loading: isPending,
        }}
        onConfirm={onImport}
        onCancel={onDismiss}
      />
      <Snackbar
        open={prompt === 'banner'}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        // Attached to the grid rather than the viewport, so the reminder stays with the grid it is about
        sx={{ position: 'absolute' }}
      >
        <Alert
          severity="warning"
          action={
            <Button
              variant="contained"
              size="small"
              loading={isPending}
              onClick={onImport}
            >
              {IMPORT_LATEST_CHANGES_TEXT}
            </Button>
          }
        >
          {summary} Import the latest changes before submitting.
        </Alert>
      </Snackbar>
    </>
  )
}
