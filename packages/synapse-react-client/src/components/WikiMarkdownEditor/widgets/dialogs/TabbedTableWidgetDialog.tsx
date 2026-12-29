import { TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { TABBED_TABLE_WIDGET_LABEL } from '../registry/links'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import styles from './TabbedTableWidgetDialog.module.scss'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'

// The textarea's height comes from its CSS class; `rows` keeps MUI from resizing it to fit its text.
const TABLE_CONTENTS_ROWS = 10
export const TABBED_TABLE_DATA_REQUIRED_MESSAGE =
  'Please enter the table data and try again.'

type TabbedTableWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'onApply' | 'onCancel'
>

function TabbedTableWidgetForm(props: TabbedTableWidgetFormProps): ReactNode {
  const { onApply, onCancel } = props
  const [tableContents, setTableContents] = useState('')

  function save(): string | undefined {
    if (tableContents.trim().length === 0) {
      return TABBED_TABLE_DATA_REQUIRED_MESSAGE
    }
    // Cells pasted from a spreadsheet are tab-separated; markdown table cells are separated by `|`.
    onApply(tableContents.replaceAll('\t', '|'))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="Tab delimited table contents"
        value={tableContents}
        onChange={e => setTableContents(e.target.value)}
        fullWidth
        autoFocus
        multiline
        rows={TABLE_CONTENTS_ROWS}
        margin="normal"
        slotProps={{ htmlInput: { className: styles.tableContents } }}
      />
    </WikiWidgetDialogForm>
  )
}

/** Writes tab-delimited text, such as cells copied from a spreadsheet, as markdown table rows. */
export default function TabbedTableWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={TABBED_TABLE_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <TabbedTableWidgetForm onApply={onApply} onCancel={onCancel} />
    </WikiWidgetDialogShell>
  )
}
