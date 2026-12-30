import { useUpdateChallenge } from '@/synapse-queries/challenge/useChallengeMutations'
import { Challenge } from '@sage-bionetworks/synapse-client'
import SelectParticipantTeamDialog from './SelectParticipantTeamDialog'

export const EDIT_CHALLENGE_TEAM_CONFIRM_TEXT = 'OK'

export type EditChallengeTeamDialogProps = {
  open: boolean
  onClose: () => void
  challenge: Challenge
}

/** Replaces the team whose members take part in a challenge */
export default function EditChallengeTeamDialog(
  props: EditChallengeTeamDialogProps,
) {
  const { open, onClose, challenge } = props
  const updateChallenge = useUpdateChallenge()

  return (
    <SelectParticipantTeamDialog
      open={open}
      onClose={onClose}
      confirmText={EDIT_CHALLENGE_TEAM_CONFIRM_TEXT}
      request={updateChallenge}
      onConfirm={(participantTeamId, closeDialog) =>
        updateChallenge.mutate(
          { challenge, participantTeamId },
          { onSuccess: closeDialog },
        )
      }
    />
  )
}
