import {
  CellChangeInfo,
  DataGridRow,
  GridModel,
  GridModelSnapshot,
} from '@/components/DataGrid/DataGridTypes'
import type { ReplicaUserInfo } from '@/components/DataGrid/hooks/useGridReplicaUsers'
import { isValidationUpToDateForRow } from '@/components/DataGrid/utils/isValidationUpToDateForRow'
import type { ITimestampStruct } from 'json-joy'
import type { JsonNode, VecNode } from 'json-joy/lib/json-crdt'
import {
  GRID_ROW_REACT_KEY_PROPERTY,
  reuseIfSameElements,
} from './DataGridUtils'
import logicalTimestampToString from '@/components/DataGrid/utils/logicalTimestampToString'
import { extractColumnValidationMessages } from './extractColumnValidationMessages'
import { getChangeTooltipText } from './getChangeTooltipText'
import {
  getRowDataNode,
  getRowNodes,
  getRowValidationNode,
} from './gridRowNodes'

export type ReplicaUserMap = ReadonlyMap<number, ReplicaUserInfo>

/**
 * Converts a snapshot of the builder's model to rows for DataSheetGrid.
 * @param modelSnapshot a snapshot of the model, taken after its latest change
 * @param replicaUserMap the known replicas, by replica id
 */
export type GridRowsBuilder = (
  modelSnapshot: GridModelSnapshot,
  replicaUserMap: ReplicaUserMap,
) => DataGridRow[]

type SnapshotRow = GridModelSnapshot['rows'][number]

type GridColumns = Pick<GridModelSnapshot, 'columnNames' | 'columnOrder'>

type NamedColumn = { colArrayIndex: number; columnName: string }

type AddCellChangeInfo = (
  gridRow: DataGridRow,
  dataNode: VecNode | undefined,
) => DataGridRow

/** Everything a row's object is built from */
type RowInputs = {
  snapshotRow: SnapshotRow
  columns: GridColumns
  validationId: ITimestampStruct | undefined
  cellIds: (ITimestampStruct | undefined)[]
}

type CachedRow = {
  inputs: RowInputs
  /** The row without change info, kept so a change of replicas adds change info to it again instead of rebuilding it */
  gridRow: DataGridRow
  replicaUserMap: ReplicaUserMap
  rowWithChangeInfo: DataGridRow
}

/**
 * Returns a {@link GridRowsBuilder} for `model`. Use one builder for the life of the model, so that each call can reuse
 * the rows of the previous one.
 *
 * A row gets a `__cellChangeInfo` map with the change category and tooltip text of every cell whose last author is in
 * `replicaUserMap`. Within one call, cells last written by the same replica share one `CellChangeInfo` object. A row with
 * no such cell has no `__cellChangeInfo`.
 *
 * A row whose values, validation, and cell CRDT ids are unchanged since the previous call, with the same
 * `replicaUserMap`, is returned as the same object, and the returned array is the previous one if every row is reused.
 * Writing a cell gives its row a new object even when the value written equals the old one, because the write changes
 * the cell's author and makes the row's validation pending.
 */
export function createGridRowsBuilder(model: GridModel): GridRowsBuilder {
  // Keyed by node, so a row keeps its entry when rows are inserted or deleted around it, and a deleted row's entry is
  // collected with its node
  const cachedRows = new WeakMap<JsonNode, CachedRow>()
  let previousRows: DataGridRow[] | undefined

  return (modelSnapshot, replicaUserMap) => {
    const columns: GridColumns = {
      columnNames: modelSnapshot.columnNames,
      columnOrder: modelSnapshot.columnOrder,
    }
    const namedColumns = getNamedColumns(columns)
    const addCellChangeInfo = createAddCellChangeInfo(
      replicaUserMap,
      namedColumns,
    )
    const rowNodes = getRowNodes(model)

    const rows = modelSnapshot.rows.map((snapshotRow, rowIndex) => {
      const rowNode: JsonNode | undefined = rowNodes[rowIndex]
      if (!rowNode) {
        // A snapshot taken before rows were deleted has rows the model no longer has. Such a row is shown from the
        // snapshot alone and not cached, because the next snapshot replaces it.
        return buildGridRow(snapshotRow, undefined, namedColumns)
      }

      const cached = cachedRows.get(rowNode)
      if (
        cached &&
        sameRowInputs(cached.inputs, rowNode, snapshotRow, columns)
      ) {
        if (cached.replicaUserMap !== replicaUserMap) {
          cached.replicaUserMap = replicaUserMap
          cached.rowWithChangeInfo = addCellChangeInfo(
            cached.gridRow,
            getRowDataNode(rowNode),
          )
        }
        return cached.rowWithChangeInfo
      }

      const gridRow = buildGridRow(snapshotRow, rowNode, namedColumns)
      const rowWithChangeInfo = addCellChangeInfo(
        gridRow,
        getRowDataNode(rowNode),
      )
      cachedRows.set(rowNode, {
        inputs: readRowInputs(rowNode, snapshotRow, columns),
        gridRow,
        replicaUserMap,
        rowWithChangeInfo,
      })
      return rowWithChangeInfo
    })

    previousRows = reuseIfSameElements(previousRows, rows)
    return previousRows
  }
}

function getNamedColumns({
  columnNames,
  columnOrder,
}: GridColumns): NamedColumn[] {
  return columnOrder.flatMap((colArrayIndex: number): NamedColumn[] => {
    const columnName = columnNames[colArrayIndex]
    return columnName ? [{ colArrayIndex, columnName }] : []
  })
}

function readRowInputs(
  rowNode: JsonNode,
  snapshotRow: SnapshotRow,
  columns: GridColumns,
): RowInputs {
  return {
    snapshotRow,
    columns,
    validationId: getRowValidationNode(rowNode)?.id,
    cellIds: readCellIds(getRowDataNode(rowNode)),
  }
}

function sameRowInputs(
  inputs: RowInputs,
  rowNode: JsonNode,
  snapshotRow: SnapshotRow,
  columns: GridColumns,
): boolean {
  return (
    inputs.snapshotRow === snapshotRow &&
    inputs.columns.columnNames === columns.columnNames &&
    inputs.columns.columnOrder === columns.columnOrder &&
    inputs.validationId === getRowValidationNode(rowNode)?.id &&
    cellIdsMatch(inputs.cellIds, getRowDataNode(rowNode))
  )
}

function buildGridRow(
  row: SnapshotRow,
  rowNode: JsonNode | undefined,
  namedColumns: NamedColumn[],
): DataGridRow {
  const rowObj: DataGridRow = {}
  for (const { colArrayIndex, columnName } of namedColumns) {
    rowObj[columnName] = row.data[colArrayIndex]
  }

  // Embed the logical timestamp as a string for use as the React key (a stable value unique to each row)
  if (rowNode) {
    rowObj[GRID_ROW_REACT_KEY_PROPERTY] = logicalTimestampToString(rowNode.id)
  }

  rowObj.__validationResults = row.metadata?.rowValidation
  if (rowObj.__validationResults) {
    rowObj.__validationStatus = rowObj.__validationResults?.isValid
      ? 'valid'
      : 'invalid'
  }

  if (!isValidationUpToDateForRow(rowNode)) {
    rowObj.__validationStatus = 'pending'
  }

  // Parse the validation messages into a Map of column name to messages
  if (rowObj.__validationResults?.allValidationMessages) {
    rowObj.__cellValidationResults = extractColumnValidationMessages(
      rowObj.__validationResults.allValidationMessages,
    )
  }

  return rowObj
}

/**
 * Returns a function that adds `__cellChangeInfo` to a row for the cells of `dataNode` whose last author is in
 * `replicaUserMap`. A row with no such cell is returned by reference.
 */
function createAddCellChangeInfo(
  replicaUserMap: ReplicaUserMap,
  namedColumns: NamedColumn[],
): AddCellChangeInfo {
  if (replicaUserMap.size === 0) return gridRow => gridRow

  const changeInfoBySid = new Map<number, CellChangeInfo>()
  replicaUserMap.forEach((info, sid) => {
    changeInfoBySid.set(sid, {
      category: info.category,
      tooltipText: getChangeTooltipText(info),
    })
  })

  return (gridRow, dataNode) => {
    if (!dataNode) return gridRow

    let cellChangeInfo: Record<string, CellChangeInfo> | undefined
    for (const { colArrayIndex, columnName } of namedColumns) {
      // A vector slot's element id is the id of the node last written there,
      // so its sid is the replica that last changed the cell.
      const authorSid = dataNode.val(colArrayIndex)?.sid
      if (authorSid === undefined) continue

      const info = changeInfoBySid.get(authorSid)
      if (!info) continue

      cellChangeInfo ??= {}
      cellChangeInfo[columnName] = info
    }

    return cellChangeInfo
      ? { ...gridRow, __cellChangeInfo: cellChangeInfo }
      : gridRow
  }
}

function readCellIds(
  dataNode: VecNode | undefined,
): (ITimestampStruct | undefined)[] {
  const length = dataNode?.length() ?? 0
  const cellIds = new Array<ITimestampStruct | undefined>(length)
  for (let i = 0; i < length; i++) {
    cellIds[i] = dataNode?.val(i)
  }
  return cellIds
}

function cellIdsMatch(
  cellIds: (ITimestampStruct | undefined)[],
  dataNode: VecNode | undefined,
): boolean {
  if (cellIds.length !== (dataNode?.length() ?? 0)) return false
  // A write replaces the id in its slot, so comparing ids by reference detects every write, including one that leaves the
  // value unchanged.
  for (let i = 0; i < cellIds.length; i++) {
    if (dataNode?.val(i) !== cellIds[i]) return false
  }
  return true
}
