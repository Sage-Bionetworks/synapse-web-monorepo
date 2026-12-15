import { getEntityTypeDisplayName } from '@/components/entity/actions/entityActionStates'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import { parseSynId } from '@/utils/functions/RegularExpressions'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  EntityBundle,
  EntityView,
  EntityRefCollectionView,
  QueryResultBundle,
  SubmissionView,
} from '@sage-bionetworks/synapse-types'

/** Why a table's tab shows a message instead of querying it: a view without scope or items, or a table without columns */
export type TableEntityEmptyState = 'noScope' | 'noColumns' | undefined

/** The name of a table's kind in the tab's messages, as the menu names it */
export function getTableTypeName(entity: Entity): string {
  return getEntityTypeDisplayName(
    convertToEntityType(entity.concreteType),
    (entity as EntityView).viewTypeMask,
  )
}

function hasUndefinedScope(bundle: EntityBundle): boolean {
  switch (bundle.entityType) {
    case EntityType.entityview:
    case EntityType.submissionview:
      return !(bundle.entity as EntityView | SubmissionView).scopeIds?.length
    case EntityType.dataset:
    case EntityType.datasetcollection:
      return !(bundle.entity as EntityRefCollectionView).items?.length
    default:
      return false
  }
}

/** Whether querying a table can return nothing, and why; undefined when it is queried */
export function getTableEntityEmptyState(
  bundle: EntityBundle,
): TableEntityEmptyState {
  if (hasUndefinedScope(bundle)) {
    return 'noScope'
  }
  if (!bundle.tableBundle?.columnModels.length) {
    return 'noColumns'
  }
  return undefined
}

/** The message shown instead of a table's query; editors are told how to fill it */
export function getTableEntityEmptyMessage(
  state: Exclude<TableEntityEmptyState, undefined>,
  tableTypeName: string,
  isDataset: boolean,
  canEdit: boolean,
): string {
  if (state === 'noColumns') {
    return (
      `This ${tableTypeName} does not have any columns.` +
      (canEdit
        ? ` Edit the Schema to add columns to this ${tableTypeName}.`
        : '')
    )
  }
  if (isDataset) {
    return (
      `This ${tableTypeName} does not have any items.` +
      (canEdit
        ? ` Select "Edit ${tableTypeName} Items" from the Tools Menu to add items to this ${tableTypeName}.`
        : '')
    )
  }
  return (
    `This ${tableTypeName} does not have a defined scope.` +
    (canEdit ? ` Edit the scope to populate the ${tableTypeName}.` : '')
  )
}

/**
 * Whether a query's results are rows of the entity, which may not be the one the query's SQL appears to name. The
 * results' `tableId` is the entity's ID, with the version the query names, if any.
 */
export function isQueryResultOfEntity(
  bundle: QueryResultBundle,
  entityId: string,
): boolean {
  const tableId = bundle.queryResult?.queryResults.tableId
  return (
    tableId != null &&
    parseSynId(tableId)?.targetId.toLowerCase() === entityId.toLowerCase()
  )
}

/**
 * Whether the rows of a query's results can be edited in the entity shown: only results of that entity, only a
 * table's or an entity view's (a dataset's rows may reference immutable versions, SWC-5870), and only when every
 * column selected is one of its columns, not an aggregate or alias
 */
export function isQueryResultEditable(
  bundle: QueryResultBundle,
  entityType: EntityType,
  entityId: string,
): boolean {
  if (entityType !== EntityType.table && entityType !== EntityType.entityview) {
    return false
  }
  return (
    isQueryResultOfEntity(bundle, entityId) &&
    (bundle.selectColumns?.every(column => column.id != null) ?? false)
  )
}
