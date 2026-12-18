import { doGet } from '@/synapse-client/HttpClient'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { BackendDestinationEnum } from '@/utils/functions/getEndpoint'
import Refresh from '@mui/icons-material/Refresh'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { ReactNode, useMemo, useState } from 'react'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import ApiTableColumnManager from './ApiTableColumnManager'
import {
  ApiTableColumn,
  createApiTableColumn,
  DEFAULT_JSON_RESULTS_KEY_NAME,
  guessApiTableColumnRenderer,
  parseApiTableColumns,
  toApiTableColumnParams,
  withoutApiTableColumns,
} from './apiTableColumnConfigs'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { parseJavaBoolean, readJavaBoolean } from './wikiWidgetValidators'

export const QUERY_REQUIRED_MESSAGE = 'A query is required.'
export const ORDER_BY_WITH_PAGING_MESSAGE =
  'Please use the Column "Sort" dropdown menu to specify the order instead of including "order by" in the query.'
export const QUERY_TABLE_PAGE_SIZE = '100'
// The rows fetched to find the query's columns
const REFRESH_COLUMNS_LIMIT = '+limit+10'

export type QueryTableConfigDialogProps = WikiWidgetDialogProps & {
  title: string
  widgetType: string
  /** The Synapse API path the query is appended to, e.g. `/query?query=` */
  servicePrefix: string
  queryPlaceholder?: string
  /** Params the widget always has, written before the others; an edited widget cannot change them */
  fixedParams?: Record<string, string>
}

// GWT's URL.encodeQueryString / decodeQueryString: URI component encoding with `+` for spaces
function encodeQueryString(text: string) {
  return encodeURIComponent(text).replaceAll('%20', '+')
}

function decodeQueryString(text: string) {
  try {
    return decodeURIComponent(text.replaceAll('+', '%20'))
  } catch {
    return text
  }
}

type QueryResultsJson = Record<string, unknown> & { headers?: string[] }

function getResultColumnNames(
  json: QueryResultsJson,
  isQueryTableResults: boolean,
  jsonResultsKeyName: string,
): string[] {
  if (isQueryTableResults) return json.headers ?? []
  const results = json[jsonResultsKeyName]
  if (Array.isArray(results) && results.length > 0) {
    return Object.keys(results[0] as object)
  }
  return []
}

function QueryTableConfigForm(props: QueryTableConfigDialogProps): ReactNode {
  const {
    initialParams,
    onApply,
    onCancel,
    widgetType,
    servicePrefix,
    queryPlaceholder,
    fixedParams,
  } = props
  const { accessToken } = useSynapseContext()
  const baseParams = useMemo(
    () => ({ ...fixedParams, ...initialParams, ...fixedParams }),
    [fixedParams, initialParams],
  )
  const hasPath = baseParams.path !== undefined
  const [query, setQuery] = useState(() => {
    const path = baseParams.path ?? ''
    return path.startsWith(servicePrefix)
      ? decodeQueryString(path.slice(servicePrefix.length))
      : path
  })
  const [isPaging, setIsPaging] = useState(
    !hasPath || readJavaBoolean(baseParams, 'paging', true),
  )
  const parsedColumns = useMemo(
    () => parseApiTableColumns(baseParams),
    [baseParams],
  )
  const [columns, setColumns] = useState(parsedColumns.columns)
  // Saving the columns read before an unreadable columnConfigN would drop it and every column after
  // it, so saving waits until Refresh Columns replaces them all.
  const [columnsError, setColumnsError] = useState(parsedColumns.error)
  const [refreshError, setRefreshError] = useState<string>()

  const servicePath = servicePrefix + encodeQueryString(query)

  function validate(): string | undefined {
    if (!query.trim()) return QUERY_REQUIRED_MESSAGE
    if (isPaging && query.toUpperCase().includes('ORDER BY ')) {
      return ORDER_BY_WITH_PAGING_MESSAGE
    }
    return undefined
  }

  const refreshColumns = useMutation({
    mutationFn: () =>
      doGet<QueryResultsJson>(
        `/repo/v1${servicePath}${REFRESH_COLUMNS_LIMIT}`,
        accessToken,
        BackendDestinationEnum.REPO_ENDPOINT,
      ),
    onSuccess: json => {
      const columnNames = getResultColumnNames(
        json,
        parseJavaBoolean(baseParams.queryTableResults),
        baseParams.jsonResultsKeyName ?? DEFAULT_JSON_RESULTS_KEY_NAME,
      )
      setColumns(
        columnNames.map((columnName): ApiTableColumn =>
          createApiTableColumn({
            columnNames: columnName,
            renderer: guessApiTableColumnRenderer(columnName),
          }),
        ),
      )
      setColumnsError(undefined)
    },
    onError: error => setRefreshError(error.message),
  })

  function onRefreshColumns() {
    const error = validate()
    setRefreshError(error)
    if (!error) refreshColumns.mutate()
  }

  function onSave() {
    const error = columnsError ?? validate()
    if (error) return error
    // Unknown params are kept; only the columns are replaced.
    const newParams = {
      ...withoutApiTableColumns(baseParams),
      path: servicePath,
      paging: String(isPaging),
      pageSize: QUERY_TABLE_PAGE_SIZE,
      ...toApiTableColumnParams(columns),
    }
    onApply(toWidgetMarkup({ widgetType, params: newParams }))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 2 }}>
        {columnsError && <Alert severity="error">{columnsError}</Alert>}
        <Box>
          <TextField
            label="Query"
            fullWidth
            autoFocus
            placeholder={queryPlaceholder}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            sx={{ mt: 1 }}
            loading={refreshColumns.isPending}
            onClick={onRefreshColumns}
          >
            Refresh Columns
          </Button>
        </Box>
        {refreshError && <Alert severity="error">{refreshError}</Alert>}
        <FormControlLabel
          control={
            <Checkbox
              checked={isPaging}
              onChange={e => setIsPaging(e.target.checked)}
            />
          }
          label="Support pagination"
        />
      </Stack>
      <ApiTableColumnManager columns={columns} onChange={setColumns} />
    </WikiWidgetDialogForm>
  )
}

/** The editor shared by the query-based API tables, `querytable` and `leaderboard`. */
export default function QueryTableConfigDialog(
  props: QueryTableConfigDialogProps,
): ReactNode {
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={props.title}
      onCancel={props.onCancel}
    >
      <QueryTableConfigForm {...props} />
    </WikiWidgetDialogShell>
  )
}
