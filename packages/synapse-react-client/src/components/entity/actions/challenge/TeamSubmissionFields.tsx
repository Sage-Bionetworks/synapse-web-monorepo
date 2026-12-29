import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { UserBadge } from '@/components/UserCard/UserBadge'
import {
  Alert,
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  InputLabel,
  Link,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Typography,
} from '@mui/material'
import {
  MemberSubmissionEligibility,
  SynapseClientError,
  Team,
  TeamSubmissionEligibility,
} from '@sage-bionetworks/synapse-client'
import { useId } from 'react'

export const SUBMIT_AS_INDIVIDUAL_LABEL = 'I am submitting as an individual'
export const SUBMIT_AS_TEAM_LABEL = 'I am submitting as part of a team'
export const SELECT_TEAM_LABEL = 'Select Team'
export const REGISTER_DIFFERENT_TEAM_LINK_TEXT = 'Register a different team'
export const REGISTER_A_TEAM_LINK_TEXT = 'Register a team'
export const NO_REGISTERED_TEAMS_TEXT = 'No registered teams were found'
export const CONTRIBUTORS_LABEL = 'Contributors'
export const MEMBER_NOT_REGISTERED_REASON = 'Not registered for the challenge.'
export const MEMBER_QUOTA_FILLED_REASON = 'Reached the submission quota.'
export const MEMBER_CONFLICTING_SUBMISSION_REASON =
  'Has a conflicting submission.'
export const getTeamNotRegisteredMessage = (teamName: string) =>
  `${teamName} is not registered for this challenge. Please register this team, or select a different team.`
export const getTeamQuotaFilledMessage = (teamName: string) =>
  `${teamName} has reached the submission quota.`

/**
 * The members who would contribute to a team submission: none when the team itself may not submit.
 */
export function getEligibleContributorIds(
  eligibility: TeamSubmissionEligibility | undefined,
): string[] {
  if (!eligibility?.teamEligibility?.isEligible) {
    return []
  }
  return (eligibility.membersEligibility ?? [])
    .filter(member => member.isEligible)
    .map(member => String(member.principalId))
}

function getTeamIneligibleMessage(
  team: Team,
  eligibility: TeamSubmissionEligibility,
): string | undefined {
  const teamEligibility = eligibility.teamEligibility
  if (!teamEligibility || teamEligibility.isEligible) {
    return undefined
  }
  const teamName = team.name ?? ''
  if (!teamEligibility.isRegistered) {
    return getTeamNotRegisteredMessage(teamName)
  }
  if (teamEligibility.isQuotaFilled) {
    return getTeamQuotaFilledMessage(teamName)
  }
  return undefined
}

function getMemberIneligibleReason(
  member: MemberSubmissionEligibility,
): string {
  if (!member.isRegistered) {
    return MEMBER_NOT_REGISTERED_REASON
  }
  if (member.isQuotaFilled) {
    return MEMBER_QUOTA_FILLED_REASON
  }
  if (member.hasConflictingSubmission) {
    return MEMBER_CONFLICTING_SUBMISSION_REASON
  }
  return ''
}

function ContributorList(props: { members: MemberSubmissionEligibility[] }) {
  return (
    <Stack>
      {props.members.map(member => {
        const principalId = String(member.principalId)
        return (
          <Stack
            key={principalId}
            direction="row"
            sx={{ alignItems: 'center', gap: 1 }}
          >
            <FormControlLabel
              control={
                <Checkbox checked={!!member.isEligible} disabled size="small" />
              }
              label={<UserBadge userId={principalId} />}
            />
            {!member.isEligible && (
              <Typography variant="body2" sx={{ color: 'grey.700' }}>
                {getMemberIneligibleReason(member)}
              </Typography>
            )}
          </Stack>
        )
      })}
    </Stack>
  )
}

export type TeamSubmissionFieldsProps = {
  /** The user's teams registered for the challenge */
  teams: Team[]
  submitAsTeam: boolean
  onSubmitAsTeamChange: (submitAsTeam: boolean) => void
  selectedTeam?: Team
  onSelectedTeamChange: (teamId: string) => void
  /** The selected team's eligibility for the chosen evaluation queue */
  eligibility?: TeamSubmissionEligibility
  isEligibilityLoading: boolean
  eligibilityError?: SynapseClientError | null
  onRegisterTeam: () => void
}

/**
 * Chooses between an individual and a team submission and, for a team submission, the team; shows
 * which of the team's members would contribute.
 */
export default function TeamSubmissionFields(props: TeamSubmissionFieldsProps) {
  const {
    teams,
    submitAsTeam,
    onSubmitAsTeamChange,
    selectedTeam,
    onSelectedTeamChange,
    eligibility,
    isEligibilityLoading,
    eligibilityError,
    onRegisterTeam,
  } = props
  const teamSelectLabelId = useId()
  const teamIneligibleMessage =
    selectedTeam && eligibility
      ? getTeamIneligibleMessage(selectedTeam, eligibility)
      : undefined

  return (
    <Stack spacing={2}>
      <RadioGroup
        value={submitAsTeam ? 'team' : 'individual'}
        onChange={e => onSubmitAsTeamChange(e.target.value === 'team')}
      >
        <FormControlLabel
          value="individual"
          control={<Radio />}
          label={SUBMIT_AS_INDIVIDUAL_LABEL}
        />
        <FormControlLabel
          value="team"
          control={<Radio />}
          label={SUBMIT_AS_TEAM_LABEL}
        />
      </RadioGroup>
      {submitAsTeam && teams.length === 0 && (
        <Box>
          <Alert severity="warning">{NO_REGISTERED_TEAMS_TEXT}</Alert>
          <Link component="button" type="button" onClick={onRegisterTeam}>
            {REGISTER_A_TEAM_LINK_TEXT}
          </Link>
        </Box>
      )}
      {submitAsTeam && teams.length > 0 && (
        <>
          {teamIneligibleMessage && (
            <Alert severity="error">{teamIneligibleMessage}</Alert>
          )}
          <Box>
            <FormControl fullWidth>
              <InputLabel id={teamSelectLabelId}>
                {SELECT_TEAM_LABEL}
              </InputLabel>
              <Select
                labelId={teamSelectLabelId}
                label={SELECT_TEAM_LABEL}
                value={selectedTeam?.id ?? ''}
                onChange={e => onSelectedTeamChange(e.target.value)}
              >
                {teams.map(team => (
                  <MenuItem key={team.id} value={team.id}>
                    {team.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Link component="button" type="button" onClick={onRegisterTeam}>
              {REGISTER_DIFFERENT_TEAM_LINK_TEXT}
            </Link>
          </Box>
          <FormControl component="fieldset">
            <FormLabel component="legend">{CONTRIBUTORS_LABEL}</FormLabel>
            {isEligibilityLoading && <SynapseSpinner />}
            {eligibilityError && <ErrorBanner error={eligibilityError} />}
            {eligibility?.teamEligibility?.isEligible && (
              <ContributorList members={eligibility.membersEligibility ?? []} />
            )}
          </FormControl>
        </>
      )}
    </Stack>
  )
}
