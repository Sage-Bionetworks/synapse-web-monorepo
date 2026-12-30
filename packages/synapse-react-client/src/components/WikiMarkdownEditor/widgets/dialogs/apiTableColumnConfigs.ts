import { decodeWidgetValue, encodeWidgetValue } from '../wikiWidgetMarkup'

/** The renderers an API table column can use, in the order SynapseWebClient listed them */
export const API_TABLE_COLUMN_RENDERERS = [
  'none',
  'userid',
  'date',
  'markdown link',
  'epochdate',
  'synapseid',
  'cancelcontrol',
] as const

export const API_TABLE_COLUMN_SORTS = ['NONE', 'DESC', 'ASC'] as const

/** One column of a `supertable`, `querytable` or `leaderboard`, as its editor row shows it */
export type ApiTableColumn = {
  /** Identifies the row while it is edited; never written */
  id: number
  /** The input column names, comma separated */
  columnNames: string
  displayName: string
  renderer: string
  sort: string
}

const COLUMN_CONFIG_PREFIX = 'columnConfig'
const FIELD_DELIMITER = ','
const COLUMN_NAMES_DELIMITER = ';'

// SynapseWebClient's guesses for well-known Synapse query result columns, by lower-case name
const RENDERER_BY_COLUMN_NAME: Record<string, string> = {
  createdbyprincipalid: 'userid',
  modifiedbyprincipalid: 'userid',
  userid: 'userid',
  submitterid: 'userid',
  createdon: 'epochdate',
  modifiedon: 'epochdate',
  entityid: 'synapseid',
  parentid: 'synapseid',
  cancelcontrol: 'cancelcontrol',
}

let nextColumnId = 0

export function createApiTableColumn(
  column: Partial<Omit<ApiTableColumn, 'id'>> = {},
): ApiTableColumn {
  return {
    id: nextColumnId++,
    columnNames: '',
    displayName: '',
    renderer: API_TABLE_COLUMN_RENDERERS[0],
    sort: API_TABLE_COLUMN_SORTS[0],
    ...column,
  }
}

/** The key of the results array in an API response, unless a table's `jsonResultsKeyName` names another */
export const DEFAULT_JSON_RESULTS_KEY_NAME = 'results'

function columnConfigKey(index: number) {
  return `${COLUMN_CONFIG_PREFIX}${index}`
}

export type ParsedApiTableColumns = {
  columns: ApiTableColumn[]
  /** Why a `columnConfigN` param could not be read; the columns before it are still returned */
  error?: string
}

/** Reads `columnConfig0`, `columnConfig1`, … up to the first missing index. */
export function parseApiTableColumns(
  params: Record<string, string> = {},
): ParsedApiTableColumns {
  const columns: ApiTableColumn[] = []
  for (let i = 0; params[columnConfigKey(i)] !== undefined; i++) {
    const parts = params[columnConfigKey(i)].split(FIELD_DELIMITER)
    if (parts.length < 3) {
      return {
        columns,
        error: `${columnConfigKey(i)}: Invalid configuration due to missing fields.`,
      }
    }
    const [renderer, displayName, columnNames, sort] = parts
    const upperCaseSort = sort?.toUpperCase() ?? API_TABLE_COLUMN_SORTS[0]
    if (
      !(API_TABLE_COLUMN_SORTS as readonly string[]).includes(upperCaseSort)
    ) {
      return {
        columns,
        error: `${columnConfigKey(i)}: Unknown sort "${sort}".`,
      }
    }
    // The optional fifth field (decimal places) is not editable, and saving drops it, as SynapseWebClient did.
    columns.push(
      createApiTableColumn({
        renderer,
        displayName: decodeWidgetValue(displayName),
        columnNames: columnNames
          .split(COLUMN_NAMES_DELIMITER)
          .filter(Boolean)
          .join(', '),
        sort: upperCaseSort,
      }),
    )
  }
  return { columns }
}

/** `params` without `columnConfig0`, `columnConfig1`, … up to the first missing index. */
export function withoutApiTableColumns(
  params: Record<string, string>,
): Record<string, string> {
  const remaining = { ...params }
  for (let i = 0; params[columnConfigKey(i)] !== undefined; i++) {
    delete remaining[columnConfigKey(i)]
  }
  return remaining
}

function toColumnConfigValue(column: ApiTableColumn): string {
  const columnNames = new Set(
    column.columnNames.split(',').map(name => name.trim()),
  )
  // The display name is encoded here and again when the widget is written, so it survives the
  // renderer splitting the value on commas.
  return [
    column.renderer,
    encodeWidgetValue(column.displayName.trim()),
    [...columnNames].map(name => name + COLUMN_NAMES_DELIMITER).join(''),
    column.sort,
  ].join(FIELD_DELIMITER)
}

/** The columns as `columnConfig0`, `columnConfig1`, … params. */
export function toApiTableColumnParams(
  columns: ApiTableColumn[],
): Record<string, string> {
  return Object.fromEntries(
    columns.map((column, index) => [
      columnConfigKey(index),
      toColumnConfigValue(column),
    ]),
  )
}

/** SynapseWebClient's best guess at the renderer for a query result column */
export function guessApiTableColumnRenderer(columnName: string): string {
  const lowerCaseColumnName = columnName.toLowerCase()
  return Object.hasOwn(RENDERER_BY_COLUMN_NAME, lowerCaseColumnName)
    ? RENDERER_BY_COLUMN_NAME[lowerCaseColumnName]
    : 'none'
}
