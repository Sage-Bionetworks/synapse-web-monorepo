import { getDataAccessManagementSubmissionsPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import {
  getActAccessApprovalsPath,
  getActDataAccessSubmissionsPath,
} from '@/utils/places/ActPlaceToken'
import { Box, Button, Stack } from '@mui/material'
import {
  AccessRequirement,
  instanceOfJsonSchemaAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import AccessRequirementIduReportDialog from './AccessRequirementIduReportDialog'

export const REVIEW_REQUESTS_TEXT = 'Review Requests'
export const REVIEW_DATA_REQUESTORS_TEXT = 'Review Data Requestors'
export const GENERATE_IDU_REPORT_TEXT = 'Generate IDU Report'
export const GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT =
  'Generate Approved Submissions Report'
export const AR_ACTIONS_LABEL = 'Access requirement actions'

export type AccessRequirementCardAction =
  | 'reviewRequests'
  | 'reviewDataRequestors'
  | 'iduReport'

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
  const [isShowingIduReport, setIsShowingIduReport] = useState(false)
  const accessRequirementId = String(accessRequirement.id)
  const isJsonSchema = instanceOfJsonSchemaAccessRequirement(accessRequirement)
  const renderAction = (action: AccessRequirementCardAction) => {
    switch (action) {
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
