import { CreateOrUpdateAccessRequirementWizard } from '@/components/CreateOrUpdateAccessRequirementWizard/CreateOrUpdateAccessRequirementWizard'
import { getDataAccessManagementSubmissionsPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { useInvalidateAccessRequirementQueries } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import {
  getActAccessApprovalsPath,
  getActDataAccessSubmissionsPath,
} from '@/utils/places/ActPlaceToken'
import { Box, Button, Stack } from '@mui/material'
import {
  AccessRequirement,
  instanceOfACTAccessRequirement,
  instanceOfJsonSchemaAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import AccessRequirementIduReportDialog from './AccessRequirementIduReportDialog'
import DeleteAccessRequirementButton from './DeleteAccessRequirementButton'
import MigrateAccessRequirementButton from './MigrateAccessRequirementButton'

export const REVIEW_REQUESTS_TEXT = 'Review Requests'
export const REVIEW_DATA_REQUESTORS_TEXT = 'Review Data Requestors'
export const EDIT_AR_TEXT = 'Edit Access Requirement'
export const GENERATE_IDU_REPORT_TEXT = 'Generate IDU Report'
export const GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT =
  'Generate Approved Submissions Report'
export const AR_ACTIONS_LABEL = 'Access requirement actions'

export type AccessRequirementCardAction =
  | 'migrate'
  | 'reviewRequests'
  | 'reviewDataRequestors'
  | 'edit'
  | 'iduReport'
  | 'delete'

export type AccessRequirementCardActionsProps = {
  accessRequirement: AccessRequirement
  /** In the order they are shown */
  actions: AccessRequirementCardAction[]
}

/** The Access and Compliance Team's actions on one access requirement */
export default function AccessRequirementCardActions({
  accessRequirement,
  actions,
}: AccessRequirementCardActionsProps) {
  const invalidateAccessRequirementQueries =
    useInvalidateAccessRequirementQueries()
  const [isEditing, setIsEditing] = useState(false)
  const [isShowingIduReport, setIsShowingIduReport] = useState(false)
  const accessRequirementId = String(accessRequirement.id)
  const isJsonSchema = instanceOfJsonSchemaAccessRequirement(accessRequirement)
  // The wizard saves on its first step, so a cancelled edit may have changed the requirement too
  const closeEditor = () => {
    setIsEditing(false)
    void invalidateAccessRequirementQueries()
  }

  const renderAction = (action: AccessRequirementCardAction) => {
    switch (action) {
      case 'migrate':
        return (
          instanceOfACTAccessRequirement(accessRequirement) && (
            <MigrateAccessRequirementButton
              accessRequirement={accessRequirement}
            />
          )
        )
      case 'reviewRequests':
        return (
          <Button
            variant="outlined"
            component={RouterLink}
            to={
              isJsonSchema
                ? getDataAccessManagementSubmissionsPath(accessRequirementId)
                : getActDataAccessSubmissionsPath({ accessRequirementId })
            }
          >
            {REVIEW_REQUESTS_TEXT}
          </Button>
        )
      case 'reviewDataRequestors':
        return (
          <Button
            variant="outlined"
            component={RouterLink}
            to={getActAccessApprovalsPath({ accessRequirementId })}
          >
            {REVIEW_DATA_REQUESTORS_TEXT}
          </Button>
        )
      case 'edit':
        return (
          <Button variant="outlined" onClick={() => setIsEditing(true)}>
            {EDIT_AR_TEXT}
          </Button>
        )
      case 'iduReport':
        return (
          <Button
            variant="outlined"
            onClick={() => setIsShowingIduReport(true)}
          >
            {isJsonSchema
              ? GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT
              : GENERATE_IDU_REPORT_TEXT}
          </Button>
        )
      case 'delete':
        return (
          <DeleteAccessRequirementButton
            accessRequirementId={accessRequirementId}
          />
        )
    }
  }

  return (
    <>
      <Stack
        direction="row"
        role="group"
        aria-label={AR_ACTIONS_LABEL}
        sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1 }}
      >
        {actions.map(action => (
          <Box key={action}>{renderAction(action)}</Box>
        ))}
      </Stack>
      {isEditing && (
        <CreateOrUpdateAccessRequirementWizard
          open
          accessRequirementId={accessRequirementId}
          onCancel={closeEditor}
          onComplete={closeEditor}
        />
      )}
      {actions.includes('iduReport') && (
        <AccessRequirementIduReportDialog
          accessRequirement={accessRequirement}
          open={isShowingIduReport}
          onClose={() => setIsShowingIduReport(false)}
        />
      )}
    </>
  )
}
