import { IDUReport } from '@/components/IDUReport/IDUReport'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material'
import {
  AccessRequirement,
  instanceOfJsonSchemaAccessRequirement,
} from '@sage-bionetworks/synapse-client'

export const IDU_REPORT_TITLE = 'Approved Intended Data Use Statements'
export const APPROVED_SUBMISSIONS_REPORT_TITLE = 'Approved Submissions'

export type AccessRequirementIduReportDialogProps = {
  accessRequirement: AccessRequirement
  open: boolean
  onClose: () => void
}

export function getIduReportSnapshotWarning(
  accessRequirement: AccessRequirement,
): string {
  // The wiki widget that renders the live version of this snapshot
  const widget = `\${iduReport?accessRestrictionId=${accessRequirement.id}}`
  return instanceOfJsonSchemaAccessRequirement(accessRequirement)
    ? `Please use the dynamic report wiki widget instead of this snapshot. ${widget}`
    : `Please use the dynamic IDU Report wiki widget instead of this snapshot. ${widget}`
}

/** A snapshot of the public information of every approved submission to a managed access requirement */
export default function AccessRequirementIduReportDialog({
  accessRequirement,
  open,
  onClose,
}: AccessRequirementIduReportDialogProps) {
  const title = instanceOfJsonSchemaAccessRequirement(accessRequirement)
    ? APPROVED_SUBMISSIONS_REPORT_TITLE
    : IDU_REPORT_TITLE
  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          {getIduReportSnapshotWarning(accessRequirement)}
        </Alert>
        {open && (
          <IDUReport accessRequirementId={String(accessRequirement.id)} />
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  )
}
