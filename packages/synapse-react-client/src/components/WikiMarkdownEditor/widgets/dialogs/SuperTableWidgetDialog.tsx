import {
  FormControlLabel,
  Checkbox,
  Stack,
  TextField,
  Alert,
} from '@mui/material'
import { ReactNode, useMemo, useState } from 'react'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import ApiTableColumnManager from './ApiTableColumnManager'
import {
  DEFAULT_JSON_RESULTS_KEY_NAME,
  parseApiTableColumns,
  toApiTableColumnParams,
} from './apiTableColumnConfigs'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { readJavaBoolean } from './wikiWidgetValidators'

export const SUPER_TABLE_WIDGET_TITLE = 'Super Table (Synapse API Based)'
const SUPER_TABLE_WIDGET_TYPE = 'supertable'
const DEFAULT_PAGE_SIZE = '10'

function SuperTableForm(props: WikiWidgetDialogProps): ReactNode {
  const { initialParams = {}, onApply, onCancel } = props
  // Without a path, every other param is ignored and the defaults are shown.
  const hasPath = initialParams.path !== undefined
  const params = hasPath ? initialParams : {}
  const [path, setPath] = useState(params.path ?? '')
  const [isPaging, setIsPaging] = useState(
    readJavaBoolean(params, 'paging', true),
  )
  const [pageSize, setPageSize] = useState(params.pageSize ?? DEFAULT_PAGE_SIZE)
  const [jsonResultsKeyName, setJsonResultsKeyName] = useState(
    params.jsonResultsKeyName ?? DEFAULT_JSON_RESULTS_KEY_NAME,
  )
  const [cssStyle, setCssStyle] = useState(params.cssStyle ?? '')
  const [isQueryTableResults, setIsQueryTableResults] = useState(
    readJavaBoolean(params, 'queryTableResults', false),
  )
  const [isShowIfLoggedInOnly, setIsShowIfLoggedInOnly] = useState(
    readJavaBoolean(params, 'showIfLoggedInOnly', false),
  )
  const parsedColumns = useMemo(
    () => parseApiTableColumns(props.initialParams),
    [props.initialParams],
  )
  const [columns, setColumns] = useState(parsedColumns.columns)

  function onSave() {
    // Saving the columns read before an unreadable columnConfigN would drop it and every column after it.
    if (parsedColumns.error) return parsedColumns.error
    // Every param is rewritten from the fields, so unknown params are dropped.
    const newParams: Record<string, string> = {}
    const putIfDefined = (key: string, value: string) => {
      if (value.trim()) newParams[key] = value
    }
    putIfDefined('path', path)
    putIfDefined('paging', String(isPaging))
    putIfDefined('queryTableResults', String(isQueryTableResults))
    putIfDefined('showIfLoggedInOnly', String(isShowIfLoggedInOnly))
    putIfDefined('pageSize', pageSize)
    putIfDefined('jsonResultsKeyName', jsonResultsKeyName)
    putIfDefined('cssStyle', cssStyle)
    onApply(
      toWidgetMarkup({
        widgetType: SUPER_TABLE_WIDGET_TYPE,
        params: { ...newParams, ...toApiTableColumnParams(columns) },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 2 }}>
        {parsedColumns.error && (
          <Alert severity="error">{parsedColumns.error}</Alert>
        )}
        <TextField
          label="URL"
          autoFocus
          value={path}
          onChange={e => setPath(e.target.value)}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isPaging}
              onChange={e => setIsPaging(e.target.checked)}
            />
          }
          label="Support pagination"
        />
        <TextField
          label="Page size"
          value={pageSize}
          onChange={e => setPageSize(e.target.value)}
        />
        <TextField
          label="JSON 'results' key name"
          value={jsonResultsKeyName}
          onChange={e => setJsonResultsKeyName(e.target.value)}
        />
        <TextField
          label="CSS style name"
          value={cssStyle}
          onChange={e => setCssStyle(e.target.value)}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isQueryTableResults}
              onChange={e => setIsQueryTableResults(e.target.checked)}
            />
          }
          label="Query table results?"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={isShowIfLoggedInOnly}
              onChange={e => setIsShowIfLoggedInOnly(e.target.checked)}
            />
          }
          label="Show if logged in only?"
        />
      </Stack>
      <ApiTableColumnManager columns={columns} onChange={setColumns} />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `supertable`: a table of the results of a Synapse API call. */
export default function SuperTableWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={SUPER_TABLE_WIDGET_TITLE}
      onCancel={props.onCancel}
    >
      <SuperTableForm {...props} />
    </WikiWidgetDialogShell>
  )
}
