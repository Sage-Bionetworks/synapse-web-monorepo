import { QueryOrDeprecatedSearchParams } from '@/components/CardContainerLogic/CardContainerLogic'
import AddToDownloadListConfirmationAlert from '@/components/download_list/AddToDownloadListConfirmationAlert/AddToDownloadListConfirmationAlert'
import { useGetAddToDownloadListRequestForCurrentQuery } from '@/components/QueryWrapper/useGetAddToDownloadListRequestForCurrentQuery'
import { NoContentPlaceholderType } from '@/components/SynapseTable/NoContentPlaceholderType'
import { useGetEntity } from '@/synapse-queries'
import { SynapseConstants } from '@/utils'
import {
  getAdditionalFilters,
  parseEntityIdAndVersionFromSqlStatement,
} from '@/utils/functions'
import { isTable } from '@/utils/functions/EntityTypeUtils'
import { DEFAULT_PAGE_SIZE } from '@/utils/SynapseConstants'
import { Box } from '@mui/material'
import { Query, QueryBundleRequest } from '@sage-bionetworks/synapse-types'
import { useQuery } from '@tanstack/react-query'
import { useAtomValue } from 'jotai'
import { lazy, Suspense, useMemo, useState } from 'react'
import { CardConfiguration } from '../CardContainer/CardConfiguration'
import { SynapseErrorBoundary } from '../error'
import FullTextSearch from '../FullTextSearch/FullTextSearch'
import ModalDownload from '../ModalDownload/ModalDownload'
import { QueryWrapperPlotNavCustomPlotParams } from '../Plot/SynapsePlot'
import { QueryContextType, useQueryContext } from '../QueryContext'
import {
  QueryVisualizationContextConsumer,
  QueryVisualizationWrapper,
  QueryVisualizationWrapperProps,
} from '../QueryVisualizationWrapper'
import { QueryWrapper, QueryWrapperProps } from '../QueryWrapper'
import { isRowSelectionVisibleAtom } from '../QueryWrapper/TableRowSelectionState'
import { QueryWrapperErrorBoundary } from '../QueryWrapperErrorBoundary'
import { SynapseTableConfiguration } from '../SynapseTable'
import SearchV2, { SearchV2Props } from '../SynapseTable/SearchV2'
import SqlEditor from '../SynapseTable/SqlEditor'
import TopLevelControls, {
  TopLevelControlsProps,
  CustomControl,
} from '../SynapseTable/TopLevelControls/TopLevelControls'
import { CustomControls } from '../SynapseTable/CustomControls/CustomControls'
import TotalQueryResults from '../TotalQueryResults'
import PlotsContainer, {
  PlotsContainerProps,
} from '../widgets/facet-nav/PlotsContainer'
import FacetFilterControls, {
  FacetFilterControlsProps,
} from '../widgets/query-filter/FacetFilterControls'
import { hasCompleteCondition } from '../QueryBuilder/queryBuilderOperations'
import {
  qbNodeToApiFilter,
  selectedFacetsToQBGroup,
} from '../QueryBuilder/queryBuilderTranslation'
import { QBGroup } from '../QueryBuilder/QueryBuilderTypes'
import { ConfirmationDialog } from '../ConfirmationDialog'
import { isFilterGroup } from '../../utils/types/IsType'
import { QueryWrapperSynapsePlotProps } from './QueryWrapperSynapsePlot'
import { RowSetView } from './RowSetView'
import QueryWrapperLoadingScreen from '../QueryWrapper/QueryWrapperLoadingScreen'
import { WaitForQueryRestoreFromUrl } from '../QueryWrapper/WaitForQueryRestoreFromUrl'

/**
 * The Query Builder is hidden on every tab that renders this nav until the
 * user opens it, and it pulls in a drag-and-drop library alongside its own
 * panel. Loading it on demand keeps all of that off the critical path for the
 * table and card views. It already renders inside a `Suspense` boundary, so
 * there is nothing else to coordinate.
 *
 * The QB tree helpers imported above stay eager — they are pure functions this
 * component calls from its own handlers, and none of them reach dnd-kit.
 */
const QueryBuilderControls = lazy(() =>
  import('../QueryBuilder/QueryBuilderControls').then(module => ({
    default: module.QueryBuilderControls,
  })),
)

export const QUERY_FILTERS_EXPANDED_CSS: string = 'isShowingFacetFilters'
export const QUERY_FILTERS_COLLAPSED_CSS: string = 'isHidingFacetFilters'

export const HAS_SELECTED_ROWS_CSS: string = 'hasSelectedRows'

type QueryWrapperPlotNavOwnProps = {
  /** Whether the displayed results should be paginated or infinite. Default for cards is true, default for table is false */
  isInfinite?: boolean
  /** Set to true when you want the query to be saved in the URL search parameters.  If you are controlling the view (such as in PortalSearch), you'll want to set this to false */
  shouldDeepLink?: boolean
  /** If onQueryChange is set, the callback will be invoked when the Query changes */
  onQueryChange?: (newQueryJson: string) => void
  /** If onQueryResultBundleChange is set, the callback will be invoked with the QueryResultBundle and the query that produced it whenever a query returns */
  onQueryResultBundleChange?: QueryWrapperProps['onQueryResultBundleChange']
  /** If initQueryJson is set, it will be the Query used in the initial QueryBundleRequest */
  initQueryJson?: string
  tableConfiguration?: SynapseTableConfiguration
  cardConfiguration?: CardConfiguration
  searchConfiguration?: Omit<
    SearchV2Props,
    'queryContext' | 'queryVisualizationContext'
  >
  facetsToPlot?: string[]
  availableFacets?: FacetFilterControlsProps['availableFacets']
  initialExpandedFacetControls?: FacetFilterControlsProps['initialExpandedFacetControls']
  customPlots?: QueryWrapperSynapsePlotProps[]
  customControls?: CustomControl[]
  defaultColumn?: string
  defaultShowSearchBox?: boolean
  lockedColumn?: QueryWrapperProps['lockedColumn']
  initialLimit?: number
  hideTopLevelControls?: boolean
  /**
   * When true, shows a `Show / Hide Query Builder` toggle in `TopLevelControls`.
   * The QB and the facet nav are mutually exclusive — turning the QB on hides
   * the facet nav entirely.
   */
  showQueryBuilderControl?: boolean
  /**
   * When true, the QB is shown by default. When `showQueryBuilderControl` is
   * also true, the user can toggle it back off from `TopLevelControls`. When
   * `showQueryBuilderControl` is false the QB is permanently displayed with
   * no toggle button.
   */
  defaultShowQueryBuilder?: boolean
} & Omit<TopLevelControlsProps, 'entityId'> &
  Pick<QueryWrapperPlotNavCustomPlotParams, 'onCustomPlotClick'> &
  Pick<
    QueryWrapperProps,
    | 'isRowSelectionVisible'
    | 'rowSelectionPrimaryKey'
    | 'isRowSelectionUIFloating'
    | 'fileIdColumnName'
    | 'fileNameColumnName'
    | 'fileVersionColumnName'
  > &
  Pick<
    QueryVisualizationWrapperProps,
    | 'defaultShowPlots'
    | 'defaultShowFacetFilter'
    | 'visibleColumnCount'
    | 'hiddenColumns'
    | 'columnAliases'
    | 'renderFacetValue'
    | 'rgbIndex'
    | 'showLastUpdatedOn'
    | 'noContentPlaceholderType'
    | 'unitDescription'
    | 'additionalFiltersSessionStorageKey'
    | 'helpConfiguration'
    | 'hideCopyToClipboard'
    | 'hideSearchBarControl'
    | 'hideVisualizationsControl'
    | 'enabledExternalAnalysisPlatforms'
    | 'lockTextMatchesQueryFilterPill'
  > &
  Pick<QueryContextType, 'combineRangeFacetConfig'>

export type QueryWrapperPlotNavProps = QueryOrDeprecatedSearchParams &
  Omit<PlotsContainerProps, 'disableFiltering'> &
  QueryWrapperPlotNavOwnProps

export type QueryWrapperPlotNavContentsProps = Pick<
  QueryWrapperPlotNavProps,
  | 'tableConfiguration'
  | 'name'
  | 'cardConfiguration'
  | 'facetsToPlot'
  | 'availableFacets'
  | 'initialExpandedFacetControls'
  | 'hideDownload'
  | 'hideAddToDownloadListMenuItem'
  | 'hideProgrammaticOptionsMenuItem'
  | 'hideQueryCount'
  | 'hideSqlEditorControl'
  | 'hideVisualizationsControl'
  | 'searchConfiguration'
  | 'enabledExternalAnalysisPlatforms'
  | 'cavaticaConnectAccountURL'
  | 'customControls'
  | 'customPlots'
  | 'fileIdColumnName'
  | 'fileNameColumnName'
  | 'fileVersionColumnName'
  | 'initialLimit'
  | 'initialPlotTypeByFacetColumnName'
  | 'defaultPlotType'
  | 'hideTopLevelControls'
  | 'showQueryBuilderControl'
  | 'defaultShowQueryBuilder'
> & {
  isFullTextSearchEnabled: boolean
  remount?: () => void
}

export function QueryWrapperPlotNavContents(
  props: QueryWrapperPlotNavContentsProps,
) {
  const {
    tableConfiguration,
    name,
    cardConfiguration,
    facetsToPlot,
    availableFacets,
    initialExpandedFacetControls,
    hideDownload,
    hideAddToDownloadListMenuItem,
    hideProgrammaticOptionsMenuItem,
    hideQueryCount,
    hideSqlEditorControl,
    hideVisualizationsControl,
    searchConfiguration,
    cavaticaConnectAccountURL,
    customControls,
    remount = () => {},
    isFullTextSearchEnabled,
    customPlots,
    initialLimit,
    initialPlotTypeByFacetColumnName,
    defaultPlotType,
    hideTopLevelControls,
    showQueryBuilderControl = false,
    defaultShowQueryBuilder = false,
  } = props
  const queryContext = useQueryContext()
  const [showExportMetadata, setShowExportMetadata] = useState(false)
  const [showQueryBuilder, setShowQueryBuilder] = useState(
    defaultShowQueryBuilder,
  )
  // Null until the user edits the tree: the Query Builder then shows the applied conditions.
  const [qbTree, setQbTree] = useState<QBGroup | null>(null)
  const [isConfirmingHideQb, setIsConfirmingHideQb] = useState(false)
  const { hasFacetedSelectColumn: isFaceted, queryMetadataQueryOptions } =
    queryContext
  const { executeQueryRequest } = queryContext
  const { isLoading: isLoadingQueryMetadata, data: queryMetadata } = useQuery(
    queryMetadataQueryOptions,
  )
  const hasFilterGroupApplied =
    queryContext.currentQueryRequest.query.additionalFilters?.some(
      isFilterGroup,
    ) ?? false
  // Conditions that arrive with the query (e.g. from a deep link) open the Query Builder, so they can be seen and edited.
  // It then stays open, as if the user had opened it, until the user hides it.
  const [prevHasFilterGroupApplied, setPrevHasFilterGroupApplied] =
    useState(false)
  if (hasFilterGroupApplied !== prevHasFilterGroupApplied) {
    setPrevHasFilterGroupApplied(hasFilterGroupApplied)
    if (
      hasFilterGroupApplied &&
      (showQueryBuilderControl || defaultShowQueryBuilder)
    ) {
      setShowQueryBuilder(true)
    }
  }

  // Facets ↔ QB transitions: switching FF → QB silently translates
  // selectedFacets into the QB tree and swaps them for a FilterGroup in
  // additionalFilters so results stay stable. Switching QB → FF prompts if
  // the QB has meaningful state (a completed condition or an applied filter),
  // since we can't losslessly reverse the translation.
  const enterQueryBuilder = () => {
    const selectedFacets = queryContext.currentQueryRequest.query.selectedFacets
    if (selectedFacets && selectedFacets.length > 0) {
      const translated = selectedFacetsToQBGroup(
        selectedFacets,
        queryMetadata?.columnModels,
      )
      const asFilter = qbNodeToApiFilter(translated)
      setQbTree(translated)
      executeQueryRequest(prev => ({
        ...prev,
        query: {
          ...prev.query,
          selectedFacets: undefined,
          additionalFilters: asFilter
            ? [
                ...(prev.query.additionalFilters ?? []).filter(
                  f => !isFilterGroup(f),
                ),
                asFilter,
              ]
            : prev.query.additionalFilters,
        },
      }))
    }
    setShowQueryBuilder(true)
  }

  const exitQueryBuilder = () => {
    setQbTree(null)
    executeQueryRequest(prev => ({
      ...prev,
      query: {
        ...prev.query,
        additionalFilters: prev.query.additionalFilters?.filter(
          f => !isFilterGroup(f),
        ),
      },
    }))
    setShowQueryBuilder(false)
  }

  const handleToggleQueryBuilder = () => {
    if (!showQueryBuilder) {
      enterQueryBuilder()
      return
    }
    if ((qbTree && hasCompleteCondition(qbTree)) || hasFilterGroupApplied) {
      setIsConfirmingHideQb(true)
      return
    }
    exitQueryBuilder()
  }

  const isRowSelectionVisible = useAtomValue(isRowSelectionVisibleAtom)

  const currentQueryRequest = queryContext.currentQueryRequest

  const hasFacetsOrFilters =
    (currentQueryRequest?.query.selectedFacets !== undefined &&
      currentQueryRequest.query.selectedFacets.length > 0) ||
    (currentQueryRequest?.query.additionalFilters !== undefined &&
      currentQueryRequest?.query.additionalFilters.length > 0)

  const addToDownloadListRequest =
    useGetAddToDownloadListRequestForCurrentQuery()

  return (
    <QueryVisualizationContextConsumer>
      {queryVisualizationContext => {
        if (queryVisualizationContext === undefined) {
          throw new Error(
            'No queryVisualizationContext found when using QueryVisualizationContextConsumer',
          )
        }

        return (
          <Box
            className={`QueryWrapperPlotNav ${
              queryVisualizationContext.showFacetFilter && !showQueryBuilder
                ? QUERY_FILTERS_EXPANDED_CSS
                : QUERY_FILTERS_COLLAPSED_CSS
            } ${isRowSelectionVisible ? HAS_SELECTED_ROWS_CSS : ''} ${
              hideTopLevelControls ? 'isHidingTopLevelControls' : ''
            } ${showQueryBuilder ? 'isShowingQueryBuilder' : ''}`}
            sx={{
              '*': {
                cursor: isLoadingQueryMetadata ? 'wait' : undefined,
              },
            }}
          >
            <QueryWrapperErrorBoundary>
              {isFullTextSearchEnabled ? (
                <FullTextSearch ftsConfig={searchConfiguration?.ftsConfig} />
              ) : (
                <SearchV2
                  {...searchConfiguration}
                  queryContext={queryContext}
                  queryVisualizationContext={queryVisualizationContext}
                />
              )}
              <SqlEditor />
              {queryVisualizationContext.showDownloadConfirmation && (
                <AddToDownloadListConfirmationAlert
                  addToDownloadListRequest={addToDownloadListRequest}
                  onClose={() =>
                    queryVisualizationContext.setShowDownloadConfirmation(false)
                  }
                />
              )}
              {!hideTopLevelControls && (
                <SynapseErrorBoundary>
                  <TopLevelControls
                    showColumnSelection={tableConfiguration !== undefined}
                    name={name}
                    hideDownload={hideDownload}
                    hideAddToDownloadListMenuItem={
                      hideAddToDownloadListMenuItem
                    }
                    hideProgrammaticOptionsMenuItem={
                      hideProgrammaticOptionsMenuItem
                    }
                    hideQueryCount={hideQueryCount}
                    hideFacetFilterControl={!isFaceted || showQueryBuilder}
                    hideVisualizationsControl={
                      !isFaceted || hideVisualizationsControl
                    }
                    hideSqlEditorControl={hideSqlEditorControl}
                    cavaticaConnectAccountURL={cavaticaConnectAccountURL}
                    remount={remount}
                    customControls={customControls}
                    showQueryBuilderControl={showQueryBuilderControl}
                    showQueryBuilder={showQueryBuilder}
                    onToggleQueryBuilder={handleToggleQueryBuilder}
                  />
                </SynapseErrorBoundary>
              )}
              {showQueryBuilder ? (
                <Suspense fallback={null}>
                  <div className="QueryBuilderControls">
                    <QueryBuilderControls
                      tree={qbTree}
                      onTreeChange={setQbTree}
                    />
                  </div>
                </Suspense>
              ) : (
                isFaceted && (
                  <FacetFilterControls
                    availableFacets={availableFacets}
                    initialExpandedFacetControls={initialExpandedFacetControls}
                  />
                )
              )}
              {/* Isolated Suspense so that metadata loading does not hide the table */}
              <Suspense fallback={null}>
                <TotalQueryResults
                  frontText={''}
                  endText={hasFacetsOrFilters ? 'filtered by' : ''}
                  hideIfUnfiltered={true}
                />
              </Suspense>
              <CustomControls
                customControls={customControls}
                remount={remount}
              />
              <PlotsContainer
                facetsToPlot={facetsToPlot}
                customPlots={customPlots}
                initialPlotTypeByFacetColumnName={
                  initialPlotTypeByFacetColumnName
                }
                defaultPlotType={defaultPlotType}
                disableFiltering={showQueryBuilder}
              />
              <RowSetView
                tableConfiguration={tableConfiguration}
                hideDownload={hideDownload}
                cardConfiguration={cardConfiguration}
                initialLimit={initialLimit}
              />
              {showExportMetadata && (
                <ModalDownload
                  getLastQueryRequest={queryContext?.getCurrentQueryRequest}
                  onClose={() => setShowExportMetadata(false)}
                />
              )}
              <ConfirmationDialog
                open={isConfirmingHideQb}
                title="Hide Query Builder?"
                content="Hiding the Query Builder will clear the conditions you've built. This can't be undone."
                confirmButtonProps={{
                  children: 'Hide Query Builder',
                  color: 'error',
                  variant: 'contained',
                }}
                onConfirm={() => {
                  setIsConfirmingHideQb(false)
                  exitQueryBuilder()
                }}
                onCancel={() => setIsConfirmingHideQb(false)}
              />
            </QueryWrapperErrorBoundary>
          </Box>
        )
      }}
    </QueryVisualizationContextConsumer>
  )
}

export default function QueryWrapperPlotNav(props: QueryWrapperPlotNavProps) {
  const {
    sql: deprecatedSql,
    tableConfiguration,
    isInfinite = !tableConfiguration,
    limit = DEFAULT_PAGE_SIZE,
    showLastUpdatedOn,
    unitDescription,
    additionalFiltersSessionStorageKey,
    helpConfiguration,
    customPlots,
    enabledExternalAnalysisPlatforms,
  } = props

  const sql = props.query?.sql ?? deprecatedSql ?? ''
  const { entityId, versionNumber } =
    parseEntityIdAndVersionFromSqlStatement(sql)

  const query: Query = useMemo(() => {
    if (props.query) {
      // use query if set
      return props.query
    } else if (props.initQueryJson) {
      // Otherwise use initQueryJson
      return JSON.parse(props.initQueryJson) as Query
    } else {
      // use the deprecated sql, searchParams, and sqlOperator
      const additionalFilters = getAdditionalFilters(
        props.searchParams,
        props.sqlOperator,
        additionalFiltersSessionStorageKey,
      )
      return {
        sql: deprecatedSql!,
        additionalFilters,
        limit: limit,
        offset: 0,
      }
    }
  }, [
    props.query,
    props.initQueryJson,
    props.searchParams,
    props.sqlOperator,
    additionalFiltersSessionStorageKey,
    deprecatedSql,
    limit,
  ])

  const [componentKey, setComponentKey] = useState(1)
  const remount = () => {
    setComponentKey(componentKey + 1)
  }

  const { data: entity } = useGetEntity(entityId, versionNumber)
  const initQueryRequest: QueryBundleRequest = {
    entityId: entityId ?? '',
    concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
    partMask:
      SynapseConstants.BUNDLE_MASK_QUERY_RESULTS |
      SynapseConstants.BUNDLE_MASK_QUERY_COUNT |
      SynapseConstants.BUNDLE_MASK_QUERY_SELECT_COLUMNS |
      SynapseConstants.BUNDLE_MASK_QUERY_MAX_ROWS_PER_PAGE |
      SynapseConstants.BUNDLE_MASK_QUERY_COLUMN_MODELS |
      SynapseConstants.BUNDLE_MASK_QUERY_FACETS |
      SynapseConstants.BUNDLE_MASK_SUM_FILES_SIZE_BYTES |
      SynapseConstants.BUNDLE_MASK_LAST_UPDATED_ON,
    query,
  }
  const isFullTextSearchEnabled =
    (entity && isTable(entity) && entity.isSearchEnabled) ?? false

  /**
   * Fully re-render the uncontrolled QueryWrapper component when the initial query changes. This eliminates a class of
   * bugs where our 'derived' state (the current query), which should be reset, is out of sync with props.
   *
   * See https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html#recommendation-fully-uncontrolled-component-with-a-key
   */
  const queryWrapperKey = `${JSON.stringify(initQueryRequest)}-${componentKey}`

  return (
    <QueryWrapper
      {...props}
      initQueryRequest={initQueryRequest}
      key={queryWrapperKey}
      isInfinite={isInfinite}
    >
      <WaitForQueryRestoreFromUrl>
        <Suspense fallback={<QueryWrapperLoadingScreen />}>
          <QueryVisualizationWrapper
            unitDescription={unitDescription}
            rgbIndex={props.rgbIndex}
            columnAliases={props.columnAliases}
            renderFacetValue={props.renderFacetValue}
            dataUseModifiersColumnName={
              props.cardConfiguration?.genericCardSchema
                ?.dataUseModifiersColumnName
            }
            helpConfiguration={helpConfiguration}
            visibleColumnCount={props.visibleColumnCount}
            hiddenColumns={props.hiddenColumns}
            defaultShowPlots={props.defaultShowPlots}
            defaultShowFacetFilter={props.defaultShowFacetFilter}
            hideCopyToClipboard={props.hideCopyToClipboard}
            defaultShowSearchBar={
              (props.defaultShowSearchBox || isFullTextSearchEnabled) &&
              !props.hideSearchBarControl
            }
            lockTextMatchesQueryFilterPill={
              props.lockTextMatchesQueryFilterPill
            }
            hideSearchBarControl={props.hideSearchBarControl}
            showLastUpdatedOn={showLastUpdatedOn}
            noContentPlaceholderType={NoContentPlaceholderType.INTERACTIVE}
            hasCustomPlots={
              Array.isArray(customPlots) && customPlots.length > 0
            }
            enabledExternalAnalysisPlatforms={enabledExternalAnalysisPlatforms}
          >
            <QueryWrapperPlotNavContents
              {...props}
              isFullTextSearchEnabled={isFullTextSearchEnabled}
              remount={remount}
            />
          </QueryVisualizationWrapper>
        </Suspense>
      </WaitForQueryRestoreFromUrl>
    </QueryWrapper>
  )
}
