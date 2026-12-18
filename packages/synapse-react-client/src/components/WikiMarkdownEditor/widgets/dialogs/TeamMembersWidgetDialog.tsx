import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { ReactNode } from 'react'
import { TEAM_MEMBER_COUNT_WIDGET_LABEL } from '../registry/teams'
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

export const TEAM_MEMBERS_WIDGET_TYPE = 'members'
export const TEAM_MEMBER_COUNT_WIDGET_TYPE = 'teammembercount'
export const TEAM_NOT_SELECTED = 'Please select a Team and try again.'

const TITLES: Record<string, string> = {
  [TEAM_MEMBERS_WIDGET_TYPE]: 'Team Members',
  [TEAM_MEMBER_COUNT_WIDGET_TYPE]: TEAM_MEMBER_COUNT_WIDGET_LABEL,
}

function TeamMembersWidgetForm(
  props: WikiWidgetDialogProps & { widgetType: string },
): ReactNode {
  const { initialParams = {}, widgetType, onApply, onCancel } = props
  const { principalId, selection, onChange } = usePrincipalSelection(
    initialParams.teamId,
  )

  const onSave = () => {
    if (!selection) {
      return TEAM_NOT_SELECTED
    }
    onApply(
      toWidgetMarkup({
        widgetType,
        params: { ...initialParams, teamId: selection.principalId },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <PrincipalSearchField
        label="Team Name"
        principalId={principalId}
        onChange={onChange}
        typeFilter={TYPE_FILTER.TEAMS_ONLY}
        autoFocus
      />
    </WikiWidgetDialogForm>
  )
}

/**
 * Inserts or edits a team's member list (`members`) or member count (`teammembercount`), writing the
 * type it was opened with.
 */
export default function TeamMembersWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const widgetType = props.widgetType ?? TEAM_MEMBERS_WIDGET_TYPE
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={TITLES[widgetType] ?? 'Widget'}
      onCancel={props.onCancel}
    >
      <TeamMembersWidgetForm {...props} widgetType={widgetType} />
    </WikiWidgetDialogShell>
  )
}
