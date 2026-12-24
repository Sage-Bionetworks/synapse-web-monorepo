import {
  EntityType,
  EntityUpdateResult,
  instanceOfEntityUpdateResults,
  PartialRow,
  PartialRowSet,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  ColumnTypeEnum,
  Row,
  SelectColumn,
} from '@sage-bionetworks/synapse-types'

/** A column of the rows being edited; a derived column (an aggregate or alias) has no id and is never saved */
export type RowEditColumn = Omit<ColumnModel, 'id'> & { id?: string }

/** A row being edited: one of the page's rows, by its `rowId`, or a new row without one */
export type EditedRow = Pick<Row, 'rowId' | 'versionNumber' | 'etag'> & {
  values: (string | null)[]
}

/** How a cell's value is edited and checked, which follows from its column's type */
export type CellValueKind =
  | 'string'
  | 'largeText'
  | 'integer'
  | 'double'
  | 'boolean'
  | 'date'
  | 'entityId'
  | 'fileHandleId'
  | 'userId'
  | 'list'

const CELL_VALUE_KINDS: Record<ColumnTypeEnum, CellValueKind> = {
  [ColumnTypeEnum.STRING]: 'string',
  [ColumnTypeEnum.LINK]: 'string',
  [ColumnTypeEnum.JSON]: 'string',
  [ColumnTypeEnum.EVALUATIONID]: 'string',
  [ColumnTypeEnum.SUBMISSIONID]: 'string',
  [ColumnTypeEnum.MEDIUMTEXT]: 'largeText',
  [ColumnTypeEnum.LARGETEXT]: 'largeText',
  [ColumnTypeEnum.INTEGER]: 'integer',
  [ColumnTypeEnum.DOUBLE]: 'double',
  [ColumnTypeEnum.BOOLEAN]: 'boolean',
  [ColumnTypeEnum.DATE]: 'date',
  [ColumnTypeEnum.ENTITYID]: 'entityId',
  [ColumnTypeEnum.FILEHANDLEID]: 'fileHandleId',
  [ColumnTypeEnum.USERID]: 'userId',
  [ColumnTypeEnum.STRING_LIST]: 'list',
  [ColumnTypeEnum.INTEGER_LIST]: 'list',
  [ColumnTypeEnum.BOOLEAN_LIST]: 'list',
  [ColumnTypeEnum.DATE_LIST]: 'list',
  [ColumnTypeEnum.USERID_LIST]: 'list',
  [ColumnTypeEnum.ENTITYID_LIST]: 'list',
}

export function getCellValueKind(column: Pick<ColumnModel, 'columnType'>) {
  return CELL_VALUE_KINDS[column.columnType as ColumnTypeEnum]
}

/** Whether a cell is chosen from its column's enumerated values */
export function hasEnumValues(column: Pick<ColumnModel, 'enumValues'>) {
  return Boolean(column.enumValues?.length)
}

export const getMaximumSizeError = (maximumSize: number) =>
  `Must be ${maximumSize} characters or less`
export const getMaximumListLengthError = (maximumListLength: number) =>
  `Must be ${maximumListLength} items or less`
export const INTEGER_ERROR = 'Value must be an integer.'
export const DOUBLE_ERROR = "Value must be a double (i.e.,'-1.234e-3')."
export const ENTITY_ID_ERROR =
  "Must be in the form of a Synapse ID. For example: 'syn123'"
export const FILE_HANDLE_ID_ERROR = 'Must be a File ID number'
export const JSON_ARRAY_ERROR = 'Must be a valid json array'

const INTEGER_PATTERN = /^[+-]?\d+$/
const MIN_INTEGER = -(2n ** 63n)
const MAX_INTEGER = 2n ** 63n - 1n
// What SynapseWebClient accepted as a double: Java's Double.parseDouble, as GWT compiles it
const DOUBLE_PATTERN =
  /^\s*[+-]?(NaN|Infinity|((\d+\.?\d*)|(\.\d+))([eE][+-]?\d+)?[dDfF]?)\s*$/
const ENTITY_ID_PATTERN = /^\s*(syn)?\d+(\.(\d)+)?\s*$/i

/** Synapse stores a blank cell as no value */
export function emptyAsNull(value: string | null | undefined): string | null {
  return value == null || value.trim() === '' ? null : value
}

/** Whether a value is a 64-bit integer, as Synapse's INTEGER and FILEHANDLEID columns hold */
function isLong(value: string) {
  if (!INTEGER_PATTERN.test(value)) {
    return false
  }
  const parsed = BigInt(value)
  return parsed >= MIN_INTEGER && parsed <= MAX_INTEGER
}

/** A list cell's items, or null when the value is not a JSON array */
export function parseList(value: string | null): unknown[] | null {
  if (value == null) {
    return null
  }
  try {
    const list: unknown = JSON.parse(value)
    return Array.isArray(list) ? list : null
  } catch {
    return null
  }
}

function getListError(column: RowEditColumn, value: string) {
  const list = parseList(value)
  if (list == null) {
    return JSON_ARRAY_ERROR
  }
  const { maximumListLength, maximumSize } = column
  if (maximumListLength != null && list.length > maximumListLength) {
    return getMaximumListLengthError(maximumListLength)
  }
  if (
    maximumSize != null &&
    list.some(item => String(item).length > maximumSize)
  ) {
    return getMaximumSizeError(maximumSize)
  }
  return undefined
}

/** Why a cell's value can't be saved in its column, or undefined when it can; a blank cell always can */
export function validateCellValue(
  column: RowEditColumn,
  value: string | null | undefined,
): string | undefined {
  const cellValue = emptyAsNull(value)
  if (cellValue == null) {
    return undefined
  }
  const kind = getCellValueKind(column)
  if (kind === 'list') {
    return getListError(column, cellValue)
  }
  if (hasEnumValues(column)) {
    return undefined
  }
  switch (kind) {
    case 'string':
      return column.maximumSize != null && cellValue.length > column.maximumSize
        ? getMaximumSizeError(column.maximumSize)
        : undefined
    case 'integer':
      return isLong(cellValue) ? undefined : INTEGER_ERROR
    case 'double':
      return DOUBLE_PATTERN.test(cellValue) ? undefined : DOUBLE_ERROR
    case 'entityId':
      return ENTITY_ID_PATTERN.test(cellValue) ? undefined : ENTITY_ID_ERROR
    case 'fileHandleId':
      return isLong(cellValue) ? undefined : FILE_HANDLE_ID_ERROR
    case 'largeText':
    case 'boolean':
    case 'date':
    case 'userId':
      return undefined
  }
}

/**
 * The columns of a page of query results, in the order of its values: each selected column of the table, or, for a
 * derived column, one without an id. Without the select columns, the table's columns.
 */
export function getQueryResultColumns(
  selectColumns: SelectColumn[] | undefined,
  columnModels: ColumnModel[],
): RowEditColumn[] {
  if (!selectColumns?.length) {
    return columnModels
  }
  const columnModelsById = new Map(columnModels.map(cm => [cm.id, cm]))
  return selectColumns.map(selectColumn => {
    const columnModel =
      selectColumn.id == null
        ? undefined
        : columnModelsById.get(selectColumn.id)
    return (
      columnModel ?? {
        name: selectColumn.name,
        columnType: selectColumn.columnType,
      }
    )
  })
}

/**
 * The names of the columns whose cells may be edited: a table's every column, but none of a view's default columns
 * (such as `id`, `name` or `etag`), which Synapse keeps from the entities the view shows
 */
export function getEditableColumnNames(
  entityType: EntityType,
  columns: RowEditColumn[],
  defaultViewColumns: Pick<ColumnModel, 'name'>[],
): Set<string> {
  const defaultNames = new Set(
    entityType === EntityType.table ? [] : defaultViewColumns.map(c => c.name),
  )
  return new Set(
    columns.map(c => c.name).filter(name => !defaultNames.has(name)),
  )
}

/** A new row starts with each column's default value */
export function getNewRowValues(columns: RowEditColumn[]): (string | null)[] {
  return columns.map(column => column.defaultValue ?? null)
}

/**
 * The cells of a saved column that changed, keyed by column id. With no original row, every cell of the new row.
 * Blank cells are sent as null, which clears them.
 */
function getChangedValues(
  columns: RowEditColumn[],
  edited: EditedRow,
  original: Row | undefined,
): Record<string, string | null> | undefined {
  if (edited.values.length !== columns.length) {
    throw new Error('The row has a different number of values than columns')
  }
  const values: Record<string, string | null> = {}
  columns.forEach((column, index) => {
    const value = emptyAsNull(edited.values[index])
    if (
      column.id != null &&
      (original == null || emptyAsNull(original.values[index]) !== value)
    ) {
      values[column.id] = value
    }
  })
  return Object.keys(values).length ? values : undefined
}

/**
 * The changes from a page's rows to the edited rows, to append to the table:
 * - a row no longer edited is deleted: its `rowId` without values
 * - an edited row of the page sends only its changed cells, with the page row's `rowId` and `etag` (a view's row must
 *   name the etag of the entity it changes)
 * - a new row sends its every cell
 * Derived columns are not sent. An empty list of rows means nothing changed.
 */
export function buildPartialRowSet(
  tableId: string,
  originalRows: Row[],
  editedRows: EditedRow[],
  columns: RowEditColumn[],
): PartialRowSet {
  const originalsById = new Map(
    originalRows.filter(row => row.rowId != null).map(row => [row.rowId!, row]),
  )
  const editedIds = new Set(editedRows.map(row => row.rowId))
  const deleted: PartialRow[] = [...originalsById.keys()]
    .filter(rowId => !editedIds.has(rowId))
    .map(rowId => ({ rowId }))
  const changed = editedRows.flatMap<PartialRow>(edited => {
    const original =
      edited.rowId == null ? undefined : originalsById.get(edited.rowId)
    if (edited.rowId != null && original == null) {
      throw new Error(
        `The edited row ${edited.rowId} is not a row of the original results`,
      )
    }
    const values = getChangedValues(columns, edited, original)
    if (values == null) {
      return []
    }
    return [
      {
        ...(original && { rowId: original.rowId, etag: original.etag }),
        // Synapse clears a cell given null, which the generated type leaves out
        values: values as Record<string, string>,
      },
    ]
  })
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.PartialRowSet',
    tableId,
    rows: [...deleted, ...changed],
  }
}

/** The entities of a view that a row change could not update */
export function getEntityUpdateFailures(
  response: TableUpdateTransactionResponse,
): EntityUpdateResult[] {
  const updateResults = response.results?.find(instanceOfEntityUpdateResults)
  return (updateResults?.updateResults ?? []).filter(
    result => result.failureCode != null,
  )
}
