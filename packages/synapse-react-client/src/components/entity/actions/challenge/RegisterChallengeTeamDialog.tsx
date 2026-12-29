import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useRegisterTeamForChallenge } from '@/synapse-queries/challenge/useChallenge'
import { useGetChallengeRegistratableTeams } from '@/synapse-queries/challenge/useChallengeTeams'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { CURRENT_USER_PROFILE_ID } from '@/utils/places/ProfilePlaceToken'
import Refresh from '@mui/icons-material/Refresh'
import {
  FormControl,
  IconButton,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useId, useState } from 'react'

export const REGISTER_TEAM_TITLE = 'Register Team'
export const REGISTER_SELECT_TEAM_LABEL = 'Select Team'
export const NO_TEAMS_FOUND_TEXT = '- No teams found'
export const CREATE_NEW_TEAM_LINK_TEXT = 'Create a new team'
export const REFRESH_TEAM_LIST_LABEL = 'Refresh team list'
export const RECRUITMENT_MESSAGE_LABEL = 'Team recruitment message'
export const REGISTER_BUTTON_TEXT = 'Register'
export const TEAM_REGISTERED_MESSAGE =
  'Successfully registered your team for the challenge.'

export const CREATE_TEAM_PATH = getPlacePath(
  'Profile',
  `${CURRENT_USER_PROFILE_ID}/teams`,
)

export type RegisterChallengeTeamDialogProps = {
  open: boolean
  onClose: () => void
  challengeId: string
  /** Called once the team is registered */
  onRegistered?: () => void
}

/**
 * Registers one of the teams the user administers for a challenge, so it may submit to the
 * challenge's evaluation queues.
 */
export default function RegisterChallengeTeamDialog(
  props: RegisterChallengeTeamDialogProps,
) {
  const { open, onClose, challengeId, onRegistered } = props
  const selectLabelId = useId()
  // undefined until the user picks a team: the first registratable team is preselected
  const [pickedTeamId, setPickedTeamId] = useState<string>()
  const [recruitmentMessage, setRecruitmentMessage] = useState('')

  const {
    data: teams,
    isLoading,
    error: teamsError,
    refetch,
    isFetching,
  } = useGetChallengeRegistratableTeams(challengeId, { enabled: open })

  const selectedTeamId = pickedTeamId ?? teams?.[0]?.id

  const {
    mutate: registerTeam,
    isPending,
    error: registerError,
    reset,
  } = useRegisterTeamForChallenge()

  function resetAndClose() {
    setPickedTeamId(undefined)
    setRecruitmentMessage('')
    reset()
    onClose()
  }

  // A sent request cannot be withdrawn, so the dialog stays open until it settles
  function cancel() {
    if (!isPending) {
      resetAndClose()
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      title={REGISTER_TEAM_TITLE}
      onCancel={cancel}
      onConfirm={() => {
        if (selectedTeamId) {
          registerTeam(
            {
              challengeId,
              teamId: selectedTeamId,
              message: recruitmentMessage,
            },
            {
              onSuccess: () => {
                resetAndClose()
                displayToast(TEAM_REGISTERED_MESSAGE, 'info')
                onRegistered?.()
              },
            },
          )
        }
      }}
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{
        children: REGISTER_BUTTON_TEXT,
        disabled: !selectedTeamId,
        loading: isPending,
      }}
      content={
        <Stack spacing={2}>
          {isLoading && <SynapseSpinner />}
          {teamsError && <ErrorBanner error={teamsError} />}
          {teams && teams.length > 0 && (
            <FormControl fullWidth>
              <InputLabel id={selectLabelId}>
                {REGISTER_SELECT_TEAM_LABEL}
              </InputLabel>
              <Select
                labelId={selectLabelId}
                label={REGISTER_SELECT_TEAM_LABEL}
                value={selectedTeamId ?? ''}
                onChange={e => setPickedTeamId(e.target.value)}
              >
                {teams.map(team => (
                  <MenuItem key={team.id} value={team.id}>
                    {team.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          {teams && teams.length === 0 && (
            <Typography variant="body1" sx={{ fontStyle: 'italic' }}>
              {NO_TEAMS_FOUND_TEXT}
            </Typography>
          )}
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Link href={CREATE_TEAM_PATH} target="_blank" rel="noopener">
              {CREATE_NEW_TEAM_LINK_TEXT}
            </Link>
            <Tooltip title={REFRESH_TEAM_LIST_LABEL}>
              <IconButton
                size="small"
                aria-label={REFRESH_TEAM_LIST_LABEL}
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                <Refresh fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
          <TextField
            label={RECRUITMENT_MESSAGE_LABEL}
            value={recruitmentMessage}
            onChange={e => setRecruitmentMessage(e.target.value)}
            fullWidth
          />
          {registerError && <ErrorBanner error={registerError} />}
        </Stack>
      }
    />
  )
}
