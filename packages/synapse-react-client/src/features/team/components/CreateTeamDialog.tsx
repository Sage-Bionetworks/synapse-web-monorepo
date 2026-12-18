import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import TextField from '@/components/TextField/TextField'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateTeam } from '@/synapse-queries/team/useTeam'
import { Alert, Stack } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const CREATE_TEAM_CONFLICT_TEXT =
  'Sorry, a team or a user with that name already exists. Please try another name.'
export const CREATE_TEAM_EMPTY_NAME_TEXT = 'Please enter a team name'
export const getTeamCreatedText = (teamName: string) =>
  `Team Created: ${teamName}`

export type CreateTeamDialogProps = {
  open: boolean
  onClose: () => void
  /** Called after the team is created and the dialog has closed */
  onCreated: (team: Team) => void
}

/** Asks for a team name and creates a team that people can't join without an invitation or an approved request */
export function CreateTeamDialog({
  open,
  onClose,
  onCreated,
}: CreateTeamDialogProps) {
  const [teamName, setTeamName] = useState('')
  const [validationError, setValidationError] = useState<string>()
  const {
    mutate: createTeam,
    isPending,
    error,
    reset,
  } = useCreateTeam({
    onSuccess: team => {
      displayToast(getTeamCreatedText(team.name), 'success')
      close()
      onCreated(team)
    },
  })

  function close() {
    setTeamName('')
    setValidationError(undefined)
    reset()
    onClose()
  }

  function submit() {
    const name = teamName.trim()
    if (name === '') {
      setValidationError(CREATE_TEAM_EMPTY_NAME_TEXT)
      return
    }
    setValidationError(undefined)
    createTeam({ name, canPublicJoin: false })
  }

  const errorText =
    validationError ??
    (error?.status === 409 ? CREATE_TEAM_CONFLICT_TEXT : error?.reason)

  return (
    <ConfirmationDialog
      open={open}
      title="Create a New Team"
      content={
        <Stack sx={{ gap: 2 }}>
          <TextField
            id="createTeamName"
            label="Team Name"
            value={teamName}
            fullWidth
            autoFocus
            onChange={event => {
              setTeamName(event.target.value)
            }}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                submit()
              }
            }}
          />
          {errorText && <Alert severity="error">{errorText}</Alert>}
        </Stack>
      }
      confirmButtonProps={{
        children: 'OK',
        disabled: isPending,
        loading: isPending,
      }}
      onConfirm={submit}
      onCancel={close}
      maxWidth="sm"
    />
  )
}
