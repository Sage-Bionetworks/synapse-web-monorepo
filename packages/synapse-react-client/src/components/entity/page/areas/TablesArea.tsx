import FullWidthAlert from '@/components/FullWidthAlert/FullWidthAlert'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import QueryWrapperPlotNav from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import SearchQueryWrapperPlotNav from '@/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { isEntityRefCollectionViewType } from '@/utils/functions/EntityTypeUtils'
import { Box } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Fragment, useMemo } from 'react'
import { TableArea } from '../entityPageAreas'
import EntityAreaLayout from './EntityAreaLayout'
import { EntityAreaProps } from './EntityAreaProps'
import EntityProvenance from './EntityProvenance'
import EntityWiki from './EntityWiki'
import {
  getTableEntityEmptyMessage,
  getTableEntityEmptyState,
  getTableTypeName,
} from './tables/tableEntityState'
import { TablePanelFeature } from './tables/TablePanelFeature'
import { useDatasetItemsFeature } from './tables/useDatasetItemsFeature'
import { useEditTableRowsFeature } from './tables/useEditTableRowsFeature'
import { useTableEntityQuery } from './tables/useTableEntityQuery'
import { useTableHeaderControls } from './tables/useTableHeaderControls'
import { useTableSchemaFeature } from './tables/useTableSchemaFeature'
import { useTableWorkingCopyFeature } from './tables/useTableWorkingCopyFeature'
import { useViewScopeFeature } from './tables/useViewScopeFeature'

export const TABLE_PROVENANCE_HEIGHT = '500px'
const TABLE_CONFIGURATION = {}
const SEARCH_INDEX_TABLE_CONFIGURATION = { showDownloadColumn: false }

export type TablesAreaProps = EntityAreaProps & {
  area: TableArea
}

function TableProvenance({ target }: EntityAreaProps) {
  const { bundle, isCurrentVersion, project } = target
  return (
    <EntityProvenance
      bundle={bundle}
      projectId={project.id}
      isCurrentVersion={isCurrentVersion}
      height={TABLE_PROVENANCE_HEIGHT}
    />
  )
}

/** A search index is searched, without its wiki */
function SearchIndexArea({ target, area }: TablesAreaProps) {
  const { bundle } = target
  return (
    <EntityAreaLayout target={target} area={area}>
      <SearchQueryWrapperPlotNav
        searchIndexId={bundle.entity.id!}
        name={bundle.entity.name}
        defaultShowPlots={false}
        defaultShowSearchBar
        tableConfiguration={SEARCH_INDEX_TABLE_CONFIGURATION}
      />
      <TableProvenance target={target} />
    </EntityAreaLayout>
  )
}

function TableEntityArea({ target, area }: TablesAreaProps) {
  const { bundle } = target
  const query = useTableEntityQuery(target, area)
  const showQueryBuilderControl = useGetFeatureFlag(
    FeatureFlagEnum.QUERY_BUILDER_CONTROL,
  )
  const header = useTableHeaderControls(target.isCurrentVersion)
  // In SynapseWebClient's order: scope, schema, then the dataset's items
  const features = Object.entries({
    viewScope: useViewScopeFeature(target),
    schema: useTableSchemaFeature(target),
    datasetItems: useDatasetItemsFeature(target, header),
    workingCopy: useTableWorkingCopyFeature(query),
    editTableRows: useEditTableRowsFeature(target, query),
  } satisfies Record<string, TablePanelFeature>)
  const hostActions = features.reduce<EntityActionConfigurationMap>(
    (actions, [, feature]) => ({ ...actions, ...feature.hostActions }),
    {},
  )

  const emptyState = getTableEntityEmptyState(bundle)
  const isQueryReplaced = features.some(([, feature]) => feature.replacesQuery)

  const { restoreCount, initQuery, onQueryChange, onQueryResultBundleChange } =
    query
  const name = bundle.entity.name
  // Its results re-render only when the query's UI starts over, not each time the tab's state changes
  const queryResults = useMemo(
    () => (
      <QueryWrapperPlotNav
        // Back or Forward to another query starts the query's UI over from it
        key={restoreCount}
        query={initQuery}
        name={name}
        defaultShowPlots={false}
        tableConfiguration={TABLE_CONFIGURATION}
        hideSqlEditorControl={false}
        showQueryBuilderControl={showQueryBuilderControl}
        onQueryChange={onQueryChange}
        onQueryResultBundleChange={onQueryResultBundleChange}
      />
    ),
    [
      restoreCount,
      initQuery,
      name,
      showQueryBuilderControl,
      onQueryChange,
      onQueryResultBundleChange,
    ],
  )

  return (
    <EntityAreaLayout
      target={target}
      area={area}
      hostActions={hostActions}
      {...header.headerControls}
    >
      {features.map(([featureName, feature]) => (
        <Fragment key={featureName}>{feature.alert}</Fragment>
      ))}
      <EntityWiki bundle={bundle} />
      {features.map(([featureName, feature]) => (
        <Fragment key={featureName}>{feature.panel}</Fragment>
      ))}
      {!isQueryReplaced && emptyState && (
        <FullWidthAlert
          variant="info"
          isGlobal={false}
          description={getTableEntityEmptyMessage(
            emptyState,
            getTableTypeName(bundle.entity),
            isEntityRefCollectionViewType(bundle.entityType),
            bundle.permissions.canCertifiedUserEdit,
          )}
        />
      )}
      {!emptyState && (
        // Hidden, not unmounted, while a feature replaces it, so that it keeps the query it shows
        <Box hidden={isQueryReplaced}>{queryResults}</Box>
      )}
      <TableProvenance target={target} />
      {features.map(([featureName, feature]) => (
        <Fragment key={featureName}>{feature.dialogs}</Fragment>
      ))}
    </EntityAreaLayout>
  )
}

/**
 * The Tables or Datasets tab of a table, view or dataset: its header, with the actions of the table's own panels,
 * then its panels' alerts, its wiki, its panels, its query (or why there is nothing to query) and its provenance
 */
export default function TablesArea(props: TablesAreaProps) {
  if (props.target.bundle.entityType === EntityType.searchindex) {
    return <SearchIndexArea {...props} />
  }
  return <TableEntityArea {...props} />
}
