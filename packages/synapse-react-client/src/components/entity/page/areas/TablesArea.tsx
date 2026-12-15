import QueryWrapperPlotNav from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import SearchQueryWrapperPlotNav from '@/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle, Query } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import { EntityAreaProps } from './EntityAreaProps'
import EntityProvenance from './EntityProvenance'
import EntityWiki from './EntityWiki'

const TABLE_PROVENANCE_HEIGHT = '500px'
/** The number of rows a table shows per page */
export const TABLE_PAGE_SIZE = 25
const TABLE_CONFIGURATION = {}
const SEARCH_INDEX_TABLE_CONFIGURATION = { showDownloadColumn: false }

/** The SQL that queries the version of a table shown; undefined is its current version */
export function getTableEntitySql(
  entityId: string,
  versionNumber?: number,
): string {
  return `SELECT * FROM ${entityId}${versionNumber == null ? '' : `.${versionNumber}`}`
}

function TableQuery({
  entityId,
  versionNumber,
  name,
}: {
  entityId: string
  versionNumber?: number
  name: string
}) {
  const query = useMemo<Query>(
    () => ({
      sql: getTableEntitySql(entityId, versionNumber),
      limit: TABLE_PAGE_SIZE,
    }),
    [entityId, versionNumber],
  )
  return (
    <QueryWrapperPlotNav
      query={query}
      name={name}
      defaultShowPlots={false}
      tableConfiguration={TABLE_CONFIGURATION}
    />
  )
}

function TableEntityQuery({
  bundle,
  versionNumber,
}: {
  bundle: EntityBundle
  versionNumber?: number
}) {
  const entityId = bundle.entity.id!
  const name = bundle.entity.name
  if (bundle.entityType === EntityType.searchindex) {
    return (
      <SearchQueryWrapperPlotNav
        searchIndexId={entityId}
        name={name}
        defaultShowPlots={false}
        defaultShowSearchBar
        tableConfiguration={SEARCH_INDEX_TABLE_CONFIGURATION}
      />
    )
  }
  return (
    <TableQuery entityId={entityId} versionNumber={versionNumber} name={name} />
  )
}

/** What the Tables or Datasets tab shows below the header of a table or dataset: its query, wiki and provenance */
export default function TablesArea({ target }: EntityAreaProps) {
  const { bundle, versionNumber, isCurrentVersion, project } = target
  return (
    <>
      <TableEntityQuery bundle={bundle} versionNumber={versionNumber} />
      <EntityWiki bundle={bundle} />
      <EntityProvenance
        bundle={bundle}
        projectId={project.id}
        isCurrentVersion={isCurrentVersion}
        height={TABLE_PROVENANCE_HEIGHT}
      />
    </>
  )
}
