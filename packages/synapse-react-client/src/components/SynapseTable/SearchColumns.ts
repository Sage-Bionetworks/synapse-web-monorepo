import { LockedColumn } from '@/utils'
import { ColumnModel, ColumnTypeEnum } from '@sage-bionetworks/synapse-types'

// Entity ID columns stay searchable: users search on Synapse IDs (PORTALS-2995)
const UNSEARCHABLE_COLUMN_TYPES: ReadonlySet<string> = new Set([
  ColumnTypeEnum.FILEHANDLEID,
  ColumnTypeEnum.DATE,
  ColumnTypeEnum.DATE_LIST,
  ColumnTypeEnum.USERID,
])

function isSearchableColumn(columnModel: ColumnModel) {
  return !UNSEARCHABLE_COLUMN_TYPES.has(columnModel.columnType)
}

/**
 * The columns a user can search in, in the order offered: the `searchable` columns in their configured order when
 * given, otherwise every column of the table. Columns of a type that can't be searched, columns the table doesn't
 * have, and the locked column are left out. Until the table's columns are known, the `searchable` columns are
 * offered as configured.
 */
export function getSearchColumns(
  searchable: readonly string[] | undefined,
  columnModels: readonly ColumnModel[] | undefined,
  lockedColumn: LockedColumn | undefined,
): string[] {
  const isUnlocked = (name: string) => name !== lockedColumn?.columnName
  if (!columnModels) {
    return (searchable ?? []).filter(isUnlocked)
  }
  const candidates = searchable
    ? searchable.flatMap(name => {
        const columnModel = columnModels.find(model => model.name === name)
        return columnModel ? [columnModel] : []
      })
    : columnModels
  return candidates
    .filter(isSearchableColumn)
    .map(columnModel => columnModel.name)
    .filter(isUnlocked)
}

/** The column a search runs in: the one the user picked, or else the first column offered. */
export function resolveSearchColumn(
  pickedColumn: string,
  searchColumns: readonly string[],
): string {
  return pickedColumn || searchColumns[0] || ''
}
