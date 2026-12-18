import ConfirmationDialog from '@/components/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useConvertAccessRequirement } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { Alert, Button } from '@mui/material'
import { ACTAccessRequirement } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'

export const MIGRATE_AR_BUTTON_TEXT = 'Migrate'
export const MIGRATE_AR_CONFIRM_TITLE =
  'Are you sure you want to migrate this Access Requirement?'
export const MIGRATE_AR_CONFIRM_TEXT =
  'Clicking OK will change this access requirement so that new data access requests will be handled within Synapse (no longer through Jira/email/spreadsheets). Please test the migration on staging (staging.synapse.org) before running on production (www.synapse.org). THIS ACTION CANNOT BE UNDONE.'
export const MIGRATE_AR_HAS_CONTACT_INFO_TEXT =
  'Sorry, you have to delete the old (html) instructions before it can be converted.  Edit the Access Requirement, add a wiki, then delete the old instructions.'
export const MIGRATE_AR_SUCCESS_TEXT =
  'Successfully converted access requirement'

export type MigrateAccessRequirementButtonProps = {
  accessRequirement: ACTAccessRequirement
}

/**
 * Converts a legacy ACT access requirement into a managed one, so requests for it are reviewed in Synapse. Its HTML
 * contact instructions must be replaced by a wiki first.
 */
export default function MigrateAccessRequirementButton({
  accessRequirement,
}: MigrateAccessRequirementButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const {
    mutate: convertAccessRequirement,
    isPending,
    error,
    reset,
  } = useConvertAccessRequirement({
    onSuccess: () => {
      setIsOpen(false)
      displayToast(MIGRATE_AR_SUCCESS_TEXT, 'success')
    },
  })
  const hasContactInfo = Boolean(accessRequirement.actContactInfo?.trim())
  const close = () => {
    setIsOpen(false)
    reset()
  }
  return (
    <>
      <Button variant="outlined" onClick={() => setIsOpen(true)}>
        {MIGRATE_AR_BUTTON_TEXT}
      </Button>
      {hasContactInfo ? (
        <ConfirmationDialog
          open={isOpen}
          title={MIGRATE_AR_BUTTON_TEXT}
          content={
            <Alert severity="error">{MIGRATE_AR_HAS_CONTACT_INFO_TEXT}</Alert>
          }
          hasCancelButton={false}
          onCancel={close}
          onConfirm={close}
        />
      ) : (
        <ConfirmationDialog
          open={isOpen}
          title={MIGRATE_AR_CONFIRM_TITLE}
          content={
            <>
              {MIGRATE_AR_CONFIRM_TEXT}
              {error && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {error.reason}
                </Alert>
              )}
            </>
          }
          onCancel={close}
          confirmButtonProps={{ disabled: isPending }}
          onConfirm={() =>
            convertAccessRequirement({
              accessRequirementId: String(accessRequirement.id),
              currentVersion: accessRequirement.versionNumber,
              etag: accessRequirement.etag,
            })
          }
        />
      )}
    </>
  )
}
