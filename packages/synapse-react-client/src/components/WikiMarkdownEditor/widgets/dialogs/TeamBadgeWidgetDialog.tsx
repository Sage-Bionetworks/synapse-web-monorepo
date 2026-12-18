import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { ReactNode } from 'react'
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

export const TEAM_BADGE_WIDGET_TYPE = 'badge'
export const TEAM_BADGE_TITLE = 'Badge'
export const TEAM_BADGE_NOTHING_SELECTED = 'No user or team was selected.'

function TeamBadgeWidgetForm(props: WikiWidgetDialogProps): ReactNode {
  const { initialParams = {}, onApply, onCancel } = props
  const { principalId, selection, onChange } = usePrincipalSelection(
    initialParams.id,
    initialParams.isUser === undefined
      ? undefined
      : initialParams.isUser === 'true',
  )

  const onSave = () => {
    if (!selection) {
      return TEAM_BADGE_NOTHING_SELECTED
    }
    onApply(
      toWidgetMarkup({
        widgetType: TEAM_BADGE_WIDGET_TYPE,
        params: {
          ...initialParams,
          isUser: String(selection.isIndividual),
          id: selection.principalId,
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <PrincipalSearchField
        label="User or team"
        principalId={principalId}
        onChange={onChange}
        typeFilter={TYPE_FILTER.ALL}
        placeholder="Enter name..."
        autoFocus
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `badge` widget: a user's or team's badge. */
export default function TeamBadgeWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={TEAM_BADGE_TITLE}
      onCancel={props.onCancel}
    >
      <TeamBadgeWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
