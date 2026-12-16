import { FileHandleLink } from '@/components/widgets/FileHandleLink'
import { DAY_IN_MS } from '@/utils/SynapseConstants'
import { Checkbox, FormControlLabel, Stack, Typography } from '@mui/material'
import { ManagedACTAccessRequirement } from '@sage-bionetworks/synapse-client'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'

export const CERTIFIED_REQUIRED_TEXT = 'Accessors must be certified.'
export const VALIDATED_PROFILE_REQUIRED_TEXT =
  'Accessors must have a validated profile.'
export const DUC_REQUIRED_TEXT = 'DUC is required.'
export const IRB_REQUIRED_TEXT = 'IRB approval is required.'
export const OTHER_DOCUMENTS_REQUIRED_TEXT = 'Other documents are required.'
export const EXPIRATION_PERIOD_LABEL = 'Expiration Period (Days)'
export const IDU_REQUIRED_TEXT = 'Intended Data Use statement is required.'
export const IDU_PUBLIC_TEXT =
  'Intended Data Use statements will be publicly available.'

export type ManagedAccessRequirementSummaryProps = {
  accessRequirement: ManagedACTAccessRequirement
}

function ReadOnlyCheckbox({
  label,
  checked,
}: {
  label: string
  checked: boolean | undefined
}) {
  return (
    <FormControlLabel
      control={<Checkbox checked={Boolean(checked)} disabled />}
      label={label}
    />
  )
}

/** What a managed access requirement asks of requestors, as read-only checkboxes */
export default function ManagedAccessRequirementSummary({
  accessRequirement,
}: ManagedAccessRequirementSummaryProps) {
  const {
    id,
    isCertifiedUserRequired,
    isValidatedProfileRequired,
    isDUCRequired,
    ducTemplateFileHandleId,
    isIRBApprovalRequired,
    areOtherAttachmentsRequired,
    expirationPeriod = 0,
    isIDURequired,
    isIDUPublic,
  } = accessRequirement
  return (
    <Stack sx={{ gap: 0.5 }}>
      <ReadOnlyCheckbox
        label={CERTIFIED_REQUIRED_TEXT}
        checked={isCertifiedUserRequired}
      />
      <ReadOnlyCheckbox
        label={VALIDATED_PROFILE_REQUIRED_TEXT}
        checked={isValidatedProfileRequired}
      />
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <ReadOnlyCheckbox label={DUC_REQUIRED_TEXT} checked={isDUCRequired} />
        {ducTemplateFileHandleId && (
          <FileHandleLink
            showDownloadIcon
            fileHandleAssociation={{
              fileHandleId: ducTemplateFileHandleId,
              associateObjectType:
                FileHandleAssociateType.AccessRequirementAttachment,
              associateObjectId: String(id),
            }}
          />
        )}
      </Stack>
      <ReadOnlyCheckbox
        label={IRB_REQUIRED_TEXT}
        checked={isIRBApprovalRequired}
      />
      <ReadOnlyCheckbox
        label={OTHER_DOCUMENTS_REQUIRED_TEXT}
        checked={areOtherAttachmentsRequired}
      />
      <Typography variant="body1">
        {EXPIRATION_PERIOD_LABEL}: {expirationPeriod / DAY_IN_MS}
      </Typography>
      <ReadOnlyCheckbox label={IDU_REQUIRED_TEXT} checked={isIDURequired} />
      <ReadOnlyCheckbox label={IDU_PUBLIC_TEXT} checked={isIDUPublic} />
    </Stack>
  )
}
