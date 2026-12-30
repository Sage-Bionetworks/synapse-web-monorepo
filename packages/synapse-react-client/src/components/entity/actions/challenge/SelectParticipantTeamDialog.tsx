import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { PrincipalSearchField } from '@/components/WikiMarkdownEditor/widgets/dialogs/PrincipalSearchField'
import { Stack } from '@mui/material'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const SELECT_PARTICIPANT_TEAM_TITLE = 'Select Participant Team'
export const PARTICIPANT_TEAM_LABEL = 'Participant team'

/** The state of the request that uses the picked team */
export type ParticipantTeamRequest = {
  isPending: boolean
  error: SynapseClientError | null
  reset: () => void
}

export type SelectParticipantTeamDialogProps = {
  open: boolean
  onClose: () => void
  /** The text of the button that sends the request */
  confirmText: string
  request: ParticipantTeamRequest
  /** Sends the request with the picked team; `closeDialog` closes the dialog once it succeeds */
  onConfirm: (participantTeamId: string, closeDialog: () => void) => void
}

/**
 * Asks for the team whose members take part in a challenge. The dialog shows the request's error and stays open
 * until the request succeeds or the user cancels; each time it opens, it starts without a team or an error.
 */
export default function SelectParticipantTeamDialog(
  props: SelectParticipantTeamDialogProps,
) {
  const { open, onClose, confirmText, request, onConfirm } = props
  const [participantTeamId, setParticipantTeamId] = useState<string | null>(
    null,
  )

  function resetAndClose() {
    setParticipantTeamId(null)
    request.reset()
    onClose()
  }

  // A sent request cannot be withdrawn, so the dialog stays open until it settles
  function cancel() {
    if (!request.isPending) {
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
          onConfirm(participantTeamId, resetAndClose)
        }
      }}
      cancelButtonProps={{ disabled: request.isPending }}
      confirmButtonProps={{
        children: confirmText,
        disabled: !participantTeamId,
        loading: request.isPending,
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
          {request.error && <ErrorBanner error={request.error} />}
        </Stack>
      }
    />
  )
}
