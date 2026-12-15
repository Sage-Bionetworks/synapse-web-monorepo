import { EntityType } from '@sage-bionetworks/synapse-client'
import { SortingState } from '@tanstack/react-table'

/** The child types a tree shows unless told otherwise: the contents of a project's Files tab */
export const DEFAULT_ENTITY_TREE_TYPES: readonly EntityType[] = [
  EntityType.folder,
  EntityType.file,
  EntityType.link,
  EntityType.recordset,
]

/**
 * The facts a tree shows of each entity.
 * - `files`: those of files and folders, including each file's size, MD5 and download
 * - `tables`: those of tables and views, including each one's type and creator, newest first
 * - `datasets`: those of `tables`, plus the number of items in each dataset or dataset collection
 */
export type EntityTreeColumnSet = 'files' | 'tables' | 'datasets'

/** The order each column set lists entities in until the user sorts by a column */
export const ENTITY_TREE_DEFAULT_SORTING: Record<
  EntityTreeColumnSet,
  SortingState
> = {
  files: [],
  tables: [{ id: 'createdOn', desc: true }],
  datasets: [{ id: 'createdOn', desc: true }],
}

export const TYPE_COLUMN_TITLE = 'Type'
export const ITEM_COUNT_COLUMN_TITLE = 'Item Count'
export const CREATED_BY_COLUMN_TITLE = 'Created By'
