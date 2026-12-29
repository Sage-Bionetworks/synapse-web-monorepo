import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import { TABLES_HELP_URL } from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorUtils'
import {
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { ReactNode, useState } from 'react'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { parseJavaBoolean, readJavaBoolean } from './wikiWidgetValidators'

export const SYNAPSE_TABLE_WIDGET_TITLE = 'Synapse Table/View'
export const SYNAPSE_TABLE_QUERY_REQUIRED_MESSAGE = 'Query is required'
const QUERY_HELP_MARKDOWN =
  'Provide a Query for any Synapse Table. Only users who have access to the Table being queried will be able to see the Table in the Wiki page.'
const QUERY_FIELD_ID = 'synapse-table-widget-query'

function SynapseTableForm(props: WikiWidgetDialogProps): ReactNode {
  const { initialParams = {}, onApply, onCancel } = props
  const [query, setQuery] = useState(initialParams.query ?? '')
  const [isQueryVisible, setIsQueryVisible] = useState(
    readJavaBoolean(initialParams, 'showquery', true),
  )
  const [isTableOnly, setIsTableOnly] = useState(
    parseJavaBoolean(initialParams.tableonly),
  )

  function onSave() {
    if (!query.trim()) return SYNAPSE_TABLE_QUERY_REQUIRED_MESSAGE
    // Unknown params are kept.
    onApply(
      toWidgetMarkup({
        widgetType: 'synapsetable',
        params: {
          ...initialParams,
          query,
          showquery: String(isQueryVisible),
          tableonly: String(isTableOnly),
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 1 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
          <Typography component="label" htmlFor={QUERY_FIELD_ID}>
            Query
          </Typography>
          <HelpPopover
            markdownText={QUERY_HELP_MARKDOWN}
            helpUrl={TABLES_HELP_URL}
            placement="bottom"
          />
        </Stack>
        <TextField
          id={QUERY_FIELD_ID}
          fullWidth
          autoFocus
          placeholder="SELECT * FROM syn12345"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isTableOnly}
              onChange={e => setIsTableOnly(e.target.checked)}
            />
          }
          label="Show a basic table only"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isQueryVisible}
              disabled={isTableOnly}
              onChange={e => setIsQueryVisible(e.target.checked)}
            />
          }
          label="Allow user to edit this query in the wiki"
        />
      </Stack>
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `synapsetable`: the results of a query on a Synapse table or view. */
export default function SynapseTableWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={SYNAPSE_TABLE_WIDGET_TITLE}
      onCancel={props.onCancel}
    >
      <SynapseTableForm {...props} />
    </WikiWidgetDialogShell>
  )
}
