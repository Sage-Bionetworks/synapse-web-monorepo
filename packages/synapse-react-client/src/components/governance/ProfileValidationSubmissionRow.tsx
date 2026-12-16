import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { Button, Link, Stack, TableCell, TableRow } from '@mui/material'
import { VerificationSubmission } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import OrcidLink from './OrcidLink'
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

type RowDialog = 'moreInfo'

/** One profile validation submission in the ACT list */
export default function ProfileValidationSubmissionRow({
  submission,
}: ProfileValidationSubmissionRowProps) {
  const [openDialog, setOpenDialog] = useState<RowDialog | null>(null)
  const closeDialog = () => setOpenDialog(null)
  const currentState = getCurrentVerificationState(submission)
  const state = currentState?.state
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
        />
      </TableCell>
    </TableRow>
  )
}
