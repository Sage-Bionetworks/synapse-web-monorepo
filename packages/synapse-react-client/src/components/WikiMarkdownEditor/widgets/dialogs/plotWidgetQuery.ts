import { parseEntityIdAndVersionFromSqlStatement } from '@/utils/functions/SqlFunctions'
import { isDefined } from './wikiWidgetValidators'

/** The columns a plot draws: its X column and its Y columns */
export type PlotColumns = { x?: string; y: string[] }

/** What a `plot` widget's `query` param selects */
export type PlotQuery = PlotColumns & {
  /** The table or view, without a version: the plot always reads its current rows */
  tableId?: string
  /** The WHERE (or else GROUP BY) clause and everything after it, or '' */
  advancedClause: string
}

// The patterns SynapseWebClient read a plot's columns back out of its query with. The X column needs a
// comma after it, so a query of one column has neither an X nor a Y column.
const X_COLUMN_PATTERN = /select\s+["']?([a-zA-Z0-9_ ]+)["']?[,]{1}/i
const Y_COLUMNS_PATTERN = /select\s+["']?([a-zA-Z0-9_ ]+)["']?[,]{1}(.+)from/i

function unquote(s: string): string {
  return s.replaceAll(/['"]/g, ' ').trim()
}

function getAdvancedClause(sql: string): string {
  const lowerCaseSql = sql.toLowerCase()
  const whereIndex = lowerCaseSql.indexOf('where')
  if (whereIndex > -1) {
    return sql.substring(whereIndex)
  }
  const groupByIndex = lowerCaseSql.indexOf('group by')
  return groupByIndex > -1 ? sql.substring(groupByIndex) : ''
}

/** Reads the table, columns and clause from a plot's query, as SynapseWebClient's plot editor did. */
export function readPlotQuery(sql: string | undefined): PlotQuery {
  if (sql === undefined) {
    return { y: [], advancedClause: '' }
  }
  const xMatch = X_COLUMN_PATTERN.exec(sql)
  const yMatch = Y_COLUMNS_PATTERN.exec(sql)
  return {
    tableId:
      parseEntityIdAndVersionFromSqlStatement(sql).entityId?.toLowerCase(),
    x: xMatch ? unquote(xMatch[1]) : undefined,
    y: yMatch ? yMatch[2].split(',').map(unquote).filter(isDefined) : [],
    advancedClause: getAdvancedClause(sql),
  }
}

/**
 * The plot's columns among the table's `columnNames`. Like SynapseWebClient, Y columns the table doesn't
 * have are dropped, and the X column falls back to the table's first column.
 */
export function choosePlotColumns(
  columns: PlotColumns,
  columnNames: string[],
): PlotColumns {
  const y = columns.y.filter(name => columnNames.includes(name))
  const { x } = columns
  if (columnNames.length > 0 && (!isDefined(x) || !columnNames.includes(x))) {
    return { x: columnNames[0], y }
  }
  return { x, y }
}

/** The query SynapseWebClient wrote for a plot: every column quoted, then the advanced clause. */
export function writePlotQuery(query: PlotQuery & { x: string }): string {
  const { x, y, tableId, advancedClause } = query
  const columns = [x, ...y].map(name => `"${name}"`).join(', ')
  const clause = isDefined(advancedClause) ? ` ${advancedClause}` : ''
  return `select ${columns} from ${tableId}${clause}`
}
