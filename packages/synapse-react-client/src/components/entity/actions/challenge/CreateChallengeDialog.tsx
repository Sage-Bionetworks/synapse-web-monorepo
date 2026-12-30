import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { PrincipalSearchField } from '@/components/WikiMarkdownEditor/widgets/dialogs/PrincipalSearchField'
import { useCreateChallenge } from '@/synapse-queries/challenge/useChallengeMutations'
import { getChallengeAreaPath } from '@/utils/places/ChallengePlaceToken'
import { Stack } from '@mui/material'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { useNavigate } from 'react-router'

export const SELECT_PARTICIPANT_TEAM_TITLE = 'Select Participant Team'
export const PARTICIPANT_TEAM_LABEL = 'Participant team'
export const CREATE_CHALLENGE_BUTTON_TEXT = 'Create Challenge'
export const CHALLENGE_CREATED_MESSAGE =
  'A challenge has been successfully associated with this project.'

export type CreateChallengeDialogProps = {
  open: boolean
  onClose: () => void
  /** The project that will run the challenge */
  projectId: string
}

/**
 * Asks for the team whose members take part in a challenge, then associates a new challenge with
 * the project and opens the project's Challenge area.
 */
export default function CreateChallengeDialog(
  props: CreateChallengeDialogProps,
) {
  const { open, onClose, projectId } = props
  const navigate = useNavigate()
  const [participantTeamId, setParticipantTeamId] = useState<string | null>(
    null,
  )

  const {
    mutate: createChallenge,
    isPending,
    error,
    reset,
  } = useCreateChallenge()

  // Each time the dialog opens, it starts without a team
  function resetAndClose() {
    setParticipantTeamId(null)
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
      title={SELECT_PARTICIPANT_TEAM_TITLE}
      onCancel={cancel}
      onConfirm={() => {
        if (participantTeamId) {
          createChallenge(
            { projectId, participantTeamId },
            {
              onSuccess: () => {
                resetAndClose()
                displayToast(CHALLENGE_CREATED_MESSAGE, 'success')
                void navigate(getChallengeAreaPath(projectId))
              },
            },
          )
        }
      }}
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{
        children: CREATE_CHALLENGE_BUTTON_TEXT,
        disabled: !participantTeamId,
        loading: isPending,
      }}
      content={
        <Stack spacing={2}>
          <PrincipalSearchField
            label={PARTICIPANT_TEAM_LABEL}
            principalId={participantTeamId}
            onChange={setParticipantTeamId}
            typeFilter={TYPE_FILTER.TEAMS_ONLY}
            autoFocus
          />
          {error && <ErrorBanner error={error} />}
        </Stack>
      }
    />
  )
}
