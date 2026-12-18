import { DialogBase } from '@/components/DialogBase'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  VerificationState,
  VerificationStateEnum,
  VerificationSubmission,
} from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import { ReactNode } from 'react'
import OrcidLink from './OrcidLink'
import ProfileValidationReviewActions from './ProfileValidationReviewActions'
import VerificationSubmissionFiles from './VerificationSubmissionFiles'

export const PROFILE_VALIDATION_DIALOG_TITLES: Record<
  VerificationStateEnum,
  string
> = {
  [VerificationStateEnum.SUBMITTED]: 'Profile Validation Pending',
  [VerificationStateEnum.APPROVED]: 'Profile Validated',
  [VerificationStateEnum.SUSPENDED]: 'Profile Validation Suspended',
  [VerificationStateEnum.REJECTED]: 'Profile Validation Suspended',
}
export const REJECTION_REASON_TITLE =
  'Why was my validated user application rejected?'
export const PUBLIC_PROFILE_INFORMATION_TITLE = 'Public profile information'
export const PRIVATE_PROFILE_INFORMATION_TITLE = 'Private profile information'
export const PRIVATE_PROFILE_INFORMATION_TEXT =
  'The following will only be visible to the Sage Bionetworks Access and Compliance Team upon submission.'
export const UPLOADED_FILES_LABEL =
  "Upload your signed and initialed Synapse Pledge AND your documentation (e.g. a letter from a signing official at your institution using your institution's letterhead) below"
export const HISTORY_LABEL = 'History'
export const HISTORY_COLUMNS = [
  'Date',
  'User',
  'State',
  'Reason',
  'ACT Internal Notes',
] as const
const PROFILE_VALIDATION_HELP_MARKDOWN =
  'Certified Users can apply to have their user profile validated. A Synapse user with a Validated Profile is eligible to request access to Bridge data (data collected in research studies conducted via self-guided mobile applications.)'
const PROFILE_VALIDATION_HELP_URL =
  'https://help.synapse.org/docs/User-Types.2007072795.html#UserAccountTiers-ValidatedUsers'

/** The state a submission is in: the last entry of its history */
export function getCurrentVerificationState(
  submission: VerificationSubmission,
): VerificationState | undefined {
  return submission.stateHistory?.at(-1)
}

/** Whether a submission in this state was turned down, so its reason is shown */
export function isTurnedDown(state: VerificationStateEnum | undefined) {
  return (
    state === VerificationStateEnum.SUSPENDED ||
    state === VerificationStateEnum.REJECTED
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="body1" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box>{children}</Box>
    </Box>
  )
}

export type ProfileValidationSubmissionDialogProps = {
  submission: VerificationSubmission
  open: boolean
  onClose: () => void
  onApprove: () => void
  /** Rejects a submitted submission or suspends an approved one */
  onReject: () => void
}

/** Everything a profile validation submission holds, for an ACT reviewer, with the actions its state allows */
export default function ProfileValidationSubmissionDialog({
  submission,
  open,
  onClose,
  onApprove,
  onReject,
}: ProfileValidationSubmissionDialogProps) {
  const currentState = getCurrentVerificationState(submission)
  const state = currentState?.state
  const isSubmitted = state === VerificationStateEnum.SUBMITTED

  return (
    <DialogBase
      open={open}
      onCancel={onClose}
      hasCloseButton
      maxWidth="lg"
      title={state ? PROFILE_VALIDATION_DIALOG_TITLES[state] : ''}
      titleHelpPopoverProps={{
        markdownText: PROFILE_VALIDATION_HELP_MARKDOWN,
        helpUrl: PROFILE_VALIDATION_HELP_URL,
      }}
      content={
        <Stack sx={{ gap: 2 }}>
          {isTurnedDown(state) && (
            <Alert severity="error">
              <AlertTitle>{REJECTION_REASON_TITLE}</AlertTitle>
              {currentState?.reason}
            </Alert>
          )}
          <Paper variant="outlined" component="section" sx={{ p: 2 }}>
            <Typography variant="headline3" component="h4" sx={{ mb: 1 }}>
              {PUBLIC_PROFILE_INFORMATION_TITLE}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Field label="First name">{submission.firstName}</Field>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Field label="Last name">{submission.lastName}</Field>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Field label="Affiliation">{submission.company}</Field>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Field label="Location">{submission.location}</Field>
              </Grid>
              <Grid size={12}>
                <Field label="ORCID">
                  <OrcidLink orcid={submission.orcid} />
                </Field>
              </Grid>
            </Grid>
          </Paper>
          <Paper variant="outlined" component="section" sx={{ p: 2 }}>
            <Typography variant="headline3" component="h4">
              {PRIVATE_PROFILE_INFORMATION_TITLE}
            </Typography>
            <Typography variant="body1" sx={{ mb: 1 }}>
              {PRIVATE_PROFILE_INFORMATION_TEXT}
            </Typography>
            <Stack sx={{ gap: 2 }}>
              <Field label="Email">
                {submission.emails?.map(email => (
                  <Typography key={email} variant="body1">
                    {email}
                  </Typography>
                ))}
              </Field>
              {isSubmitted && (
                <Field label={UPLOADED_FILES_LABEL}>
                  <VerificationSubmissionFiles submission={submission} />
                </Field>
              )}
              <Field label={HISTORY_LABEL}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {HISTORY_COLUMNS.map(column => (
                        <TableCell key={column}>{column}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {submission.stateHistory?.map(historyEntry => (
                      <TableRow
                        key={`${historyEntry.createdOn}-${historyEntry.state}`}
                      >
                        <TableCell>
                          {historyEntry.createdOn &&
                            formatDate(dayjs(historyEntry.createdOn))}
                        </TableCell>
                        <TableCell>
                          <UserBadge userId={historyEntry.createdBy} />
                        </TableCell>
                        <TableCell>{historyEntry.state}</TableCell>
                        <TableCell>{historyEntry.reason}</TableCell>
                        <TableCell>{historyEntry.notes}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Field>
            </Stack>
          </Paper>
        </Stack>
      }
      actions={
        <>
          <Button variant="outlined" onClick={onClose}>
            Close
          </Button>
          <ProfileValidationReviewActions
            state={state}
            onApprove={onApprove}
            onReject={onReject}
          />
        </>
      }
    />
  )
}
