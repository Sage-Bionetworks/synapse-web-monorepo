import { TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { REFERENCE_WIDGET_LABEL } from '../registry/links'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'

const REFERENCE_WIDGET_TYPE = 'reference'
export const REFERENCE_REQUIRED_MESSAGE = 'A reference is required.'

type ReferenceWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'onApply' | 'onCancel'
>

function ReferenceWidgetForm(props: ReferenceWidgetFormProps): ReactNode {
  const { initialParams, onApply, onCancel } = props
  const [reference, setReference] = useState(initialParams?.text ?? '')

  function save(): string | undefined {
    if (reference.trim().length === 0) {
      return REFERENCE_REQUIRED_MESSAGE
    }
    // Other params of an edited reference are kept, as SynapseWebClient kept them.
    onApply(
      toWidgetMarkup({
        widgetType: REFERENCE_WIDGET_TYPE,
        params: { ...initialParams, inlineWidget: 'true', text: reference },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="Reference"
        value={reference}
        onChange={e => setReference(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits an inline `reference` widget (a footnote). */
export default function ReferenceWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={REFERENCE_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <ReferenceWidgetForm
        initialParams={initialParams}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
