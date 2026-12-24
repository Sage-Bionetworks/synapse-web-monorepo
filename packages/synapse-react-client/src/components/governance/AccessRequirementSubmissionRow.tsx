import { UserBadge } from '@/components/UserCard/UserBadge'
import { formatDate } from '@/utils/functions/DateFormatter'
import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { Link, TableCell, TableRow, Typography } from '@mui/material'
import {
  DataaccessSubmission,
  DataaccessSubmissionStateEnum,
} from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import { Link as RouterLink } from 'react-router'
export const SHOW_TEXT = 'Show'

export type AccessRequirementSubmissionRowProps = {
  submission: DataaccessSubmission
}

/** One data access submission of an access requirement, with a link to its reviewer page */
export default function AccessRequirementSubmissionRow({
  submission,
}: AccessRequirementSubmissionRowProps) {
  const submissionId = submission.id ?? ''

  return (
    <TableRow>
      <TableCell>
        <Link
          component={RouterLink}
          to={getDataAccessManagementSubmissionPath(submissionId)}
        >
          {SHOW_TEXT}
        </Link>
      </TableCell>
      <TableCell>
        {submission.state}
        {submission.state === DataaccessSubmissionStateEnum.REJECTED &&
          submission.rejectedReason && (
            <Typography variant="smallText1" component="div">
              {submission.rejectedReason}
            </Typography>
          )}
      </TableCell>
      <TableCell>
        {submission.submittedOn && formatDate(dayjs(submission.submittedOn))}
      </TableCell>
      <TableCell>
        <UserBadge userId={submission.submittedBy} />
      </TableCell>
      <TableCell>{submission.researchProjectSnapshot?.institution}</TableCell>
    </TableRow>
  )
}
