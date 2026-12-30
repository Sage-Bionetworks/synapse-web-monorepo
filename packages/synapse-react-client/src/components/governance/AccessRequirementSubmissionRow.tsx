import RejectDataAccessRequestModal from '@/components/dataaccess/RejectDataAccessRequestModal'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useUpdateDataAccessSubmissionState } from '@/synapse-queries/dataaccess/useDataAccessSubmission'
import { formatDate } from '@/utils/functions/DateFormatter'
import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import {
  Button,
  Link,
  Stack,
  TableCell,
  TableRow,
  Typography,
} from '@mui/material'
import {
  DataaccessSubmission,
  DataaccessSubmissionStateEnum,
} from '@sage-bionetworks/synapse-client'
import { SubmissionState } from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import {
  APPROVE_TEXT,
  REJECT_TEXT,
} from '@/components/governance/governanceTexts'

export const SHOW_TEXT = 'Show'

export type AccessRequirementSubmissionRowProps = {
  submission: DataaccessSubmission
}

/**
 * One data access submission of an access requirement, with the reviewer's actions. Approving or rejecting refreshes
 * the submission lists, which live under the reviewer search query key.
 */
export default function AccessRequirementSubmissionRow({
  submission,
}: AccessRequirementSubmissionRowProps) {
  const [isRejectOpen, setIsRejectOpen] = useState(false)
  const {
    mutate: updateState,
    isPending,
    error,
  } = useUpdateDataAccessSubmissionState()
  const submissionId = submission.id ?? ''
  const isSubmitted =
    submission.state === DataaccessSubmissionStateEnum.SUBMITTED

  return (
    <TableRow>
      <TableCell>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
          <Link
            component={RouterLink}
            to={getDataAccessManagementSubmissionPath(submissionId)}
          >
            {SHOW_TEXT}
          </Link>
          {isSubmitted && (
            <>
              <Button
                variant="contained"
                size="small"
                disabled={isPending}
                onClick={() =>
                  updateState({
                    submissionId,
                    newState: SubmissionState.APPROVED,
                  })
                }
              >
                {APPROVE_TEXT}
              </Button>
              <Button
                variant="outlined"
                color="error"
                size="small"
                disabled={isPending}
                onClick={() => setIsRejectOpen(true)}
              >
                {REJECT_TEXT}
              </Button>
            </>
          )}
        </Stack>
        {error && <ErrorBanner error={error} />}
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
      {isSubmitted && isRejectOpen && (
        <RejectDataAccessRequestModal
          submissionId={submissionId}
          open
          onClose={() => setIsRejectOpen(false)}
        />
      )}
    </TableRow>
  )
}
