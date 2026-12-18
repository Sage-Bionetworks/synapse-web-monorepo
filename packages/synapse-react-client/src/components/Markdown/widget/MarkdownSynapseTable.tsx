import { useSynapseContext } from '@/utils/context/SynapseContext'
import { DEFAULT_PAGE_SIZE } from '@/utils/SynapseConstants'
import { Query } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import QueryWrapperPlotNav from '../../QueryWrapperPlotNav/QueryWrapperPlotNav'
import StandaloneQueryWrapper from '../../StandaloneQueryWrapper/StandaloneQueryWrapper'

export type MarkdownSynapseTableProps = {
  query: string
  /** Whether the SQL query is shown; when missing, the app's `wikiTablesShowQueryByDefault` decides */
  showquery?: string
  tableonly: string
  /** The number of rows shown per page */
  limit?: string
  /** The number of rows skipped before the first one shown */
  offset?: string
}

function parseRowCount(value: string | undefined, fallback: number): number {
  return value && /^\d+$/.test(value.trim()) ? Number(value) : fallback
}

/**
 * The query a `synapsetable` widget shows. As in SynapseWebClient, a `limit` or `offset` that is not a whole number is
 * ignored.
 */
export function getSynapseTableWidgetQuery({
  query,
  limit,
  offset,
}: Pick<MarkdownSynapseTableProps, 'query' | 'limit' | 'offset'>): Query {
  return {
    sql: query,
    limit: parseRowCount(limit, DEFAULT_PAGE_SIZE),
    offset: parseRowCount(offset, 0),
  }
}

export default function MarkdownSynapseTable(props: MarkdownSynapseTableProps) {
  const { query, showquery, tableonly, limit, offset } = props
  const { wikiTablesShowQueryByDefault } = useSynapseContext()
  const showQuery =
    showquery === undefined
      ? wikiTablesShowQueryByDefault
      : showquery === 'true'
  const tableOnly = tableonly === 'true'
  const name = 'Items'
  const tableQuery = useMemo(
    () => getSynapseTableWidgetQuery({ query, limit, offset }),
    [query, limit, offset],
  )
  if (tableOnly) {
    return <StandaloneQueryWrapper query={tableQuery} name={name} />
  }

  return (
    <QueryWrapperPlotNav
      query={tableQuery}
      hideSqlEditorControl={!showQuery}
      name={name}
      defaultShowPlots={false}
      tableConfiguration={{}}
    />
  )
}
