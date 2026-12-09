import {
  Alert,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { DragDropProvider } from '@dnd-kit/react'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useConstant } from '@/utils/hooks/useConstant'
import { useDeepCompareMemoize } from 'use-deep-compare-effect'
import { isFilterGroup } from '../../utils/types/IsType'
import { useQueryContext } from '../QueryContext'
import { useQueryVisualizationContext } from '../QueryVisualizationWrapper'
import { FilterGroupNode } from './FilterGroupNode'
import { useQueryBuilderDrag } from './queryBuilderDnd'
import {
  apiFilterGroupToQBGroup,
  qbNodeToApiFilter,
} from './queryBuilderTranslation'
import { qbTreeToReadable } from './qbTreeToReadable'
import { QueryBuilderInternalContextProvider } from './QueryBuilderInternalContext'
import {
  countQBLeafPredicates,
  FILTER_LIMIT_VIOLATION_MESSAGES,
  findFilterLimitViolation,
  MAX_FILTER_LEAF_PREDICATES,
} from './queryBuilderLimits'
import styles from './QueryBuilderControls.module.scss'
import {
  addNodeToGroup,
  clearGroup,
  defaultQBGroup,
  newBlankCondition,
  newEmptyGroup,
  removeNode,
  updateCondition,
  updateGroup,
} from './queryBuilderOperations'
import { QBSqlPreviewPlaceholder } from './QBSqlPreviewPlaceholder'
import { QBCondition, QBGroup, QBNode } from './QueryBuilderTypes'
import { useQBFacetSourceMetadata } from './useQBFacetSourceMetadata'
import { useQBValueDisplayName } from './useQBValueDisplayName'

export const QB_INEXPRESSIBLE_APPLIED_CONDITIONS_TEXT =
  "The Query Builder can't show the conditions applied to these results. Updating the results replaces them."

// The SQL formatter is only needed once the SQL tab is opened.
const QBSqlPreview = lazy(() =>
  import('./QBSqlPreview').then(module => ({
    default: module.QBSqlPreview,
  })),
)

export type QueryBuilderControlsProps = {
  /**
   * The QB tree. When null, the tree of the applied `FilterGroup` (e.g. one restored from a deep link) is rendered, or
   * an empty default tree when none is applied or the QB can't express the applied one exactly.
   */
  tree: QBGroup | null
  /** Called with the next tree after any dispatched edit. */
  onTreeChange: (next: QBGroup) => void
  /**
   * When true, the property picker only offers columns that have facet
   * metadata (Cohort Builder mode). Defaults to false.
   */
  onlyFacetedColumns?: boolean
}

type SummaryMode = 'plain-english' | 'sql'

/**
 * Top-level Query Builder panel. Uses `useQBFacetSourceMetadata()` — must be
 * rendered inside the Suspense boundary that already wraps
 * `QueryVisualizationWrapper` in `QueryWrapperPlotNav`. Facet metadata is
 * pulled from a companion query that strips the QB's own `FilterGroup` out
 * of `additionalFilters` so pill values remain stable while the user builds.
 */
export function QueryBuilderControls(props: QueryBuilderControlsProps) {
  const { tree, onTreeChange, onlyFacetedColumns = false } = props
  const { columnModels, facetResults } = useQBFacetSourceMetadata()
  const { executeQueryRequest, getCurrentQueryRequest, currentQueryRequest } =
    useQueryContext()

  // Created once: defaultQBGroup() makes new node IDs, which would remount every row on each render.
  const defaultTree = useConstant(defaultQBGroup)
  // Deep-compared so unrelated query changes keep the hydrated tree's node IDs.
  const appliedFilterGroup = useDeepCompareMemoize(
    currentQueryRequest.query.additionalFilters?.find(isFilterGroup),
  )
  const appliedTree = useMemo(
    () =>
      appliedFilterGroup &&
      apiFilterGroupToQBGroup(appliedFilterGroup, columnModels),
    [appliedFilterGroup, columnModels],
  )
  const isAppliedFilterGroupInexpressible =
    appliedFilterGroup !== undefined && appliedTree === undefined
  const activeTree = tree ?? appliedTree ?? defaultTree
  const filterGroup = useMemo(() => qbNodeToApiFilter(activeTree), [activeTree])

  // Validate everything Update Results would send: non-QB filters count toward the server's limits too.
  const limitViolation = useMemo(() => {
    const preserved = (
      getCurrentQueryRequest().query.additionalFilters ?? []
    ).filter(f => !isFilterGroup(f))
    return findFilterLimitViolation(
      filterGroup ? [...preserved, filterGroup] : preserved,
    )
  }, [filterGroup, getCurrentQueryRequest])
  const limitViolationMessageId = useId()

  const onApply = useCallback(() => {
    executeQueryRequest(prev => {
      // Preserve any non-QB additionalFilters (e.g. lockedColumn constraints
      // introduced by portal detail pages) — Update Results only owns the
      // FilterGroup slot.
      const preserved = (prev.query.additionalFilters ?? []).filter(
        f => !isFilterGroup(f),
      )
      const next = filterGroup ? [...preserved, filterGroup] : preserved
      return {
        ...prev,
        query: {
          ...prev.query,
          additionalFilters: next.length > 0 ? next : undefined,
        },
      }
    })
  }, [filterGroup, executeQueryRequest])

  const { getColumnDisplayName } = useQueryVisualizationContext()
  const getValueDisplayName = useQBValueDisplayName(columnModels, facetResults)

  const [summaryMode, setSummaryMode] = useState<SummaryMode>('plain-english')

  const rootRef = useRef<HTMLDivElement>(null)
  // A node added by the user may land below the fold; it is revealed once the parent renders the updated tree.
  const nodeIdToRevealRef = useRef<string | null>(null)
  useEffect(() => {
    const nodeId = nodeIdToRevealRef.current
    if (nodeId == null) return
    const element = rootRef.current?.querySelector(
      `[data-qb-node-id="${CSS.escape(nodeId)}"]`,
    )
    if (element == null) return
    nodeIdToRevealRef.current = null
    element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [activeTree])

  const addNodeAt = useCallback(
    (groupId: string, node: QBNode) => {
      nodeIdToRevealRef.current = node.id
      onTreeChange(addNodeToGroup(activeTree, groupId, node))
    },
    [activeTree, onTreeChange],
  )
  const addConditionAt = useCallback(
    (groupId: string) => addNodeAt(groupId, newBlankCondition(null, null)),
    [addNodeAt],
  )
  const addChildGroupAt = useCallback(
    (groupId: string) => addNodeAt(groupId, newEmptyGroup()),
    [addNodeAt],
  )
  const clearGroupAt = useCallback(
    (groupId: string) => {
      onTreeChange(clearGroup(activeTree, groupId))
    },
    [activeTree, onTreeChange],
  )
  const updateGroupAt = useCallback(
    (
      groupId: string,
      patch: Partial<Omit<QBGroup, 'kind' | 'id' | 'children'>>,
    ) => {
      onTreeChange(updateGroup(activeTree, groupId, patch))
    },
    [activeTree, onTreeChange],
  )
  const removeGroupAt = useCallback(
    (groupId: string) => {
      onTreeChange(removeNode(activeTree, groupId))
    },
    [activeTree, onTreeChange],
  )
  const updateConditionAt = useCallback(
    (conditionId: string, patch: Partial<Omit<QBCondition, 'kind' | 'id'>>) => {
      onTreeChange(updateCondition(activeTree, conditionId, patch))
    },
    [activeTree, onTreeChange],
  )
  const removeConditionAt = useCallback(
    (conditionId: string) => {
      onTreeChange(removeNode(activeTree, conditionId))
    },
    [activeTree, onTreeChange],
  )
  const dragHandlers = useQueryBuilderDrag(activeTree, onTreeChange)

  const isAtLeafPredicateLimit =
    countQBLeafPredicates(activeTree) >= MAX_FILTER_LEAF_PREDICATES

  const contextValue = useMemo(
    () => ({
      columnModels,
      facetResults,
      onlyFacetedColumns,
      isAtLeafPredicateLimit,
      getColumnDisplayName,
      getValueDisplayName,
      addConditionAt,
      addChildGroupAt,
      clearGroupAt,
      updateGroupAt,
      removeGroupAt,
      updateConditionAt,
      removeConditionAt,
    }),
    [
      columnModels,
      facetResults,
      onlyFacetedColumns,
      isAtLeafPredicateLimit,
      getColumnDisplayName,
      getValueDisplayName,
      addConditionAt,
      addChildGroupAt,
      clearGroupAt,
      updateGroupAt,
      removeGroupAt,
      updateConditionAt,
      removeConditionAt,
    ],
  )

  const readable = useMemo(
    () =>
      qbTreeToReadable(activeTree, getColumnDisplayName, getValueDisplayName),
    [activeTree, getColumnDisplayName, getValueDisplayName],
  )

  return (
    <QueryBuilderInternalContextProvider value={contextValue}>
      <DragDropProvider {...dragHandlers}>
        <div ref={rootRef} className={styles.root}>
          {isAppliedFilterGroupInexpressible && (
            <Alert severity="warning">
              {QB_INEXPRESSIBLE_APPLIED_CONDITIONS_TEXT}
            </Alert>
          )}
          <div className={styles.summaryBar}>
            <div className={styles.summaryHeader}>
              <span className={styles.summaryLabel}>Query Summary</span>
              <ToggleButtonGroup
                className={styles.summaryModeToggle}
                size="small"
                exclusive
                value={summaryMode}
                onChange={(_event, next: SummaryMode | null) => {
                  if (next != null) setSummaryMode(next)
                }}
                aria-label="Query summary display mode"
              >
                <ToggleButton value="plain-english" aria-label="Show summary">
                  Summary
                </ToggleButton>
                <ToggleButton value="sql" aria-label="Show SQL">
                  SQL
                </ToggleButton>
              </ToggleButtonGroup>
            </div>
            <div
              className={styles.summaryContent}
              aria-live="polite"
              aria-atomic="true"
            >
              {summaryMode === 'plain-english' ? (
                readable
              ) : (
                <Suspense fallback={<QBSqlPreviewPlaceholder />}>
                  <QBSqlPreview tree={activeTree} />
                </Suspense>
              )}
            </div>
          </div>

          <FilterGroupNode group={activeTree} isRoot />

          <div className={styles.applyRow}>
            {limitViolation && (
              <Typography
                id={limitViolationMessageId}
                variant="smallText1"
                color="error"
              >
                {FILTER_LIMIT_VIOLATION_MESSAGES[limitViolation]}
              </Typography>
            )}
            <Button
              variant="contained"
              color="primary"
              onClick={onApply}
              className={styles.applyButton}
              disabled={limitViolation !== undefined}
              aria-describedby={
                limitViolation ? limitViolationMessageId : undefined
              }
            >
              Update Results
            </Button>
          </div>
        </div>
      </DragDropProvider>
    </QueryBuilderInternalContextProvider>
  )
}
