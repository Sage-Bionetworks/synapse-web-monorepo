import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateChallenge } from '@/synapse-queries/challenge/useChallengeMutations'
import { getChallengeAreaPath } from '@/utils/places/ChallengePlaceToken'
import { useNavigate } from 'react-router'
import SelectParticipantTeamDialog from './SelectParticipantTeamDialog'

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
  const createChallenge = useCreateChallenge()

  return (
    <SelectParticipantTeamDialog
      open={open}
      onClose={onClose}
      confirmText={CREATE_CHALLENGE_BUTTON_TEXT}
      request={createChallenge}
      onConfirm={(participantTeamId, closeDialog) =>
        createChallenge.mutate(
          { projectId, participantTeamId },
          {
            onSuccess: () => {
              closeDialog()
              displayToast(CHALLENGE_CREATED_MESSAGE, 'success')
              void navigate(getChallengeAreaPath(projectId))
            },
          },
        )
      }
    />
  )
}
