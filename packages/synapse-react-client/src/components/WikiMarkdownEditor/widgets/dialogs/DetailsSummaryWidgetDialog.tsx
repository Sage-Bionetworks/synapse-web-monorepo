import { TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { DETAILS_SUMMARY_WIDGET_LABEL } from '../registry/links'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'

const DETAILS_ROWS = 10

type DetailsSummaryWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'onApply' | 'onCancel'
>

function DetailsSummaryWidgetForm(
  props: DetailsSummaryWidgetFormProps,
): ReactNode {
  const { onApply, onCancel } = props
  const [summary, setSummary] = useState('')
  const [details, setDetails] = useState('')

  function save(): string | undefined {
    if (summary.trim().length === 0 || details.trim().length === 0) {
      return 'Please specify both a summary and details.'
    }
    onApply(
      `\n<details>\n\n<summary>${summary}</summary>\n\n${details}\n\n</details>\n`,
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="Label"
        value={summary}
        onChange={e => setSummary(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
      <TextField
        label="Details"
        value={details}
        onChange={e => setDetails(e.target.value)}
        fullWidth
        multiline
        rows={DETAILS_ROWS}
        margin="normal"
      />
    </WikiWidgetDialogForm>
  )
}

/** Writes an HTML `<details>` section that is collapsed to its summary. It does not edit existing sections. */
export default function DetailsSummaryWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={DETAILS_SUMMARY_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <DetailsSummaryWidgetForm onApply={onApply} onCancel={onCancel} />
    </WikiWidgetDialogShell>
  )
}
