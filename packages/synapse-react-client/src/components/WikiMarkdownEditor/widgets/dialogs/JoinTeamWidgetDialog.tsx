import { Checkbox, FormControlLabel, Stack, TextField } from '@mui/material'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { ReactNode, useState } from 'react'
import { JOIN_TEAM_WIDGET_LABEL } from '../registry/teams'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  PrincipalSearchField,
  usePrincipalSelection,
} from './PrincipalSearchField'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { parseJavaBoolean } from './wikiWidgetValidators'

export const JOIN_TEAM_WIDGET_TYPE = 'jointeam'
export const JOIN_TEAM_NO_TEAM = 'Please select a team.'
export const JOIN_TEAM_DEFAULTS = {
  text: 'Join',
  isMemberMessage: 'Already a member',
  successMessage: 'Successfully joined',
  requestOpenText: 'Your request to join this team has been sent.',
} as const

function JoinTeamWidgetForm(props: WikiWidgetDialogProps): ReactNode {
  const { initialParams = {}, onApply, onCancel } = props
  const { principalId, selection, onChange } = usePrincipalSelection(
    initialParams.teamId,
  )
  const [text, setText] = useState(
    initialParams.text ?? JOIN_TEAM_DEFAULTS.text,
  )
  const [isMemberMessage, setIsMemberMessage] = useState(
    initialParams.isMemberMessage ?? JOIN_TEAM_DEFAULTS.isMemberMessage,
  )
  const [successMessage, setSuccessMessage] = useState(
    initialParams.successMessage ?? JOIN_TEAM_DEFAULTS.successMessage,
  )
  const [requestOpenText, setRequestOpenText] = useState(
    initialParams.requestOpenText ?? JOIN_TEAM_DEFAULTS.requestOpenText,
  )
  // `showProfileForm` is the param older join buttons used for challenge sign-ups.
  const [isChallenge, setIsChallenge] = useState(
    parseJavaBoolean(
      'isChallenge' in initialParams
        ? initialParams.isChallenge
        : initialParams.showProfileForm,
    ),
  )
  const [allowMessage, setAllowMessage] = useState(
    !parseJavaBoolean(initialParams.isSimpleRequestButton),
  )

  const onSave = () => {
    // As in SynapseWebClient, a widget that already names a team keeps it when the box is cleared.
    const teamId = selection?.principalId ?? initialParams.teamId
    if (!teamId) {
      return JOIN_TEAM_NO_TEAM
    }
    onApply(
      toWidgetMarkup({
        widgetType: JOIN_TEAM_WIDGET_TYPE,
        params: {
          ...initialParams,
          teamId,
          isChallenge: String(isChallenge),
          isSimpleRequestButton: String(!allowMessage),
          isMemberMessage,
          successMessage,
          text,
          requestOpenText,
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 1 }}>
        <PrincipalSearchField
          label="Team"
          principalId={principalId}
          onChange={onChange}
          typeFilter={TYPE_FILTER.TEAMS_ONLY}
          autoFocus
        />
        <TextField
          label="Wiki text for non-members"
          value={text}
          onChange={e => setText(e.target.value)}
          fullWidth
        />
        <TextField
          label="Wiki text for members"
          value={isMemberMessage}
          onChange={e => setIsMemberMessage(e.target.value)}
          fullWidth
        />
        <TextField
          label={'"Successfully joined" notification wiki text'}
          value={successMessage}
          onChange={e => setSuccessMessage(e.target.value)}
          fullWidth
        />
        <TextField
          label={'"Team request pending" wiki text'}
          value={requestOpenText}
          onChange={e => setRequestOpenText(e.target.value)}
          fullWidth
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isChallenge}
              onChange={e => setIsChallenge(e.target.checked)}
            />
          }
          label="Is this a challenge sign-up?"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={allowMessage}
              onChange={e => setAllowMessage(e.target.checked)}
            />
          }
          label="Allow joining user to provide a message?"
        />
      </Stack>
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `jointeam` widget: a button to join or request to join a team. */
export default function JoinTeamWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={JOIN_TEAM_WIDGET_LABEL}
      onCancel={props.onCancel}
    >
      <JoinTeamWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
