import { RejectProfileValidationRequestModal } from '@/components/dataaccess/RejectProfileValidationRequestModal'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { Button, Link, Stack, TableCell, TableRow } from '@mui/material'
import { VerificationSubmission } from '@sage-bionetworks/synapse-client'
import { VerificationStateEnum as LegacyVerificationStateEnum } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import OrcidLink from './OrcidLink'
import ProfileValidationApproveDialog from './ProfileValidationApproveDialog'
import ProfileValidationReviewActions from './ProfileValidationReviewActions'
import ProfileValidationSubmissionDialog, {
  getCurrentVerificationState,
  isTurnedDown,
} from './ProfileValidationSubmissionDialog'
import VerificationSubmissionFiles from './VerificationSubmissionFiles'

/** The columns SynapseWebClient hid on extra-small screens */
export const HIDDEN_ON_XS_SX = { display: { xs: 'none', sm: 'table-cell' } }

export type ProfileValidationSubmissionRowProps = {
  submission: VerificationSubmission
}

type RowDialog = 'approve' | 'reject' | 'moreInfo'

/** One profile validation submission in the ACT list, with the review actions its state allows */
export default function ProfileValidationSubmissionRow({
  submission,
}: ProfileValidationSubmissionRowProps) {
  const [openDialog, setOpenDialog] = useState<RowDialog | null>(null)
  const closeDialog = () => setOpenDialog(null)
  const currentState = getCurrentVerificationState(submission)
  const state = currentState?.state
  const submissionId = submission.id!
  const userId = submission.createdBy!

  return (
    <TableRow>
      <TableCell sx={HIDDEN_ON_XS_SX}>{state}</TableCell>
      <TableCell>
        <Link
          component={RouterLink}
          to={getProfilePlacePath({ userId })}
          target="_blank"
        >
          {userId}
        </Link>
      </TableCell>
      <TableCell sx={HIDDEN_ON_XS_SX}>{submission.firstName}</TableCell>
      <TableCell sx={HIDDEN_ON_XS_SX}>{submission.lastName}</TableCell>
      <TableCell sx={HIDDEN_ON_XS_SX}>{submission.company}</TableCell>
      <TableCell sx={HIDDEN_ON_XS_SX}>{submission.location}</TableCell>
      <TableCell sx={HIDDEN_ON_XS_SX}>
        <OrcidLink orcid={submission.orcid} />
      </TableCell>
      <TableCell sx={{ overflowWrap: 'anywhere' }}>
        {submission.emails?.map(email => (
          <div key={email}>{email}</div>
        ))}
      </TableCell>
      <TableCell>
        <VerificationSubmissionFiles submission={submission} />
      </TableCell>
      <TableCell>{isTurnedDown(state) && currentState?.reason}</TableCell>
      <TableCell>
        <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>
          <ProfileValidationReviewActions
            state={state}
            size="small"
            onApprove={() => setOpenDialog('approve')}
            onReject={() => setOpenDialog('reject')}
          />
          <Button
            size="small"
            variant="contained"
            onClick={() => setOpenDialog('moreInfo')}
          >
            More Info
          </Button>
        </Stack>
        <ProfileValidationSubmissionDialog
          submission={submission}
          open={openDialog === 'moreInfo'}
          onClose={closeDialog}
          onApprove={() => setOpenDialog('approve')}
          onReject={() => setOpenDialog('reject')}
        />
        <ProfileValidationApproveDialog
          verificationSubmissionId={submissionId}
          open={openDialog === 'approve'}
          onClose={closeDialog}
        />
        {state && openDialog === 'reject' && (
          <RejectProfileValidationRequestModal
            verificationSubmissionId={submissionId}
            currentState={LegacyVerificationStateEnum[state]}
            open
            onClose={closeDialog}
          />
        )}
      </TableCell>
    </TableRow>
  )
}
