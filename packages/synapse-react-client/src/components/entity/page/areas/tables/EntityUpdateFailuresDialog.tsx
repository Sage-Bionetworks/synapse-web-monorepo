import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { Typography } from '@mui/material'
import { EntityUpdateResult } from '@sage-bionetworks/synapse-client'

export const ENTITY_UPDATE_FAILURES_TITLE =
  'Unable to update the following files'

export type EntityUpdateFailuresDialogProps = {
  /** The entities whose rows of a view could not be saved */
  failures: EntityUpdateResult[]
  onClose: () => void
}

/** Says which entities a view's row changes could not update, and why */
export default function EntityUpdateFailuresDialog({
  failures,
  onClose,
}: EntityUpdateFailuresDialogProps) {
  return (
    <ConfirmationDialog
      open
      title={ENTITY_UPDATE_FAILURES_TITLE}
      content={failures.map(failure => (
        <Typography key={failure.entityId} sx={{ mb: 1 }}>
          {failure.entityId} ({failure.failureCode}):{' '}
          {failure.failureMessage ?? ''}
        </Typography>
      ))}
      hasCancelButton={false}
      onConfirm={onClose}
      onCancel={onClose}
    />
  )
}
