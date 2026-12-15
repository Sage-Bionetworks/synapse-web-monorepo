import {
  fixDefaultContentType,
  TEXT_COMMA_SEPARATED_VALUES,
  TEXT_TAB_SEPARATED_VALUES,
} from '@/utils/ContentTypeUtils'
import {
  getGridCellUsage,
  GRID_CELL_LIMIT,
  GRID_CELL_LIMIT_LABEL,
  GridSize,
} from './gridCellUsage'

/** Shown with an upload's limitations, wherever a file can add to a grid */
export const GRID_CELL_LIMIT_ADVICE = `Grids work best under ${GRID_CELL_LIMIT_LABEL} total cells. Larger grids may become slow or unstable.`

/** The estimated size of a cell in a CSV or TSV file: about 50 MB holds a million cells */
export const ESTIMATED_BYTES_PER_TABLE_CELL = 50

/** The types of files whose rows can become grid rows. Other files can't add cells by themselves. */
const TABLE_CONTENT_TYPES: ReadonlySet<string> = new Set([
  TEXT_COMMA_SEPARATED_VALUES,
  TEXT_TAB_SEPARATED_VALUES,
])

export type FileNameTypeAndSize = Pick<File, 'name' | 'type' | 'size'>

// Typed as the uploader records it, so a CSV the browser reports without a type still counts
function isTableFile({ name, type }: FileNameTypeAndSize) {
  return TABLE_CONTENT_TYPES.has(fixDefaultContentType(type, name))
}

function estimateCellCount(bytes: number) {
  return bytes / ESTIMATED_BYTES_PER_TABLE_CELL
}

function couldExceedLimit(gridSize: GridSize, addedCellCount: number) {
  return getGridCellUsage(gridSize).cellCount + addedCellCount > GRID_CELL_LIMIT
}

function getSizeWarning(fileCount: number) {
  const subject =
    fileCount === 1
      ? 'Based on its size, this file'
      : 'Based on their size, these files'
  return `${subject} could produce a grid with more than ${GRID_CELL_LIMIT_LABEL} cells. You can continue, but grids this large may become slow or unstable.`
}

/**
 * A warning for when the CSV and TSV files among `files` could, by their size, take a grid of
 * `gridSize` over the cell limit, or `undefined` when they couldn't. The upload can still go on.
 */
export function getGridUploadSizeWarning(
  gridSize: GridSize,
  files: readonly FileNameTypeAndSize[],
): string | undefined {
  const tableFiles = files.filter(isTableFile)
  const tableBytes = tableFiles.reduce((total, file) => total + file.size, 0)
  if (
    tableFiles.length === 0 ||
    !couldExceedLimit(gridSize, estimateCellCount(tableBytes))
  ) {
    return undefined
  }
  return getSizeWarning(tableFiles.length)
}

/**
 * A warning for when importing `file` into a grid of `gridSize` could, by its size, take the grid
 * over the cell limit, or `undefined` when it couldn't. The import reads any file as a table, so
 * its type doesn't matter.
 *
 * @param csvColumnCount the file's column count, once known. Each imported row fills every column
 *   of the grid, so the file's rows are estimated from its own width and counted at the grid's.
 *   Until then, the file is taken to be as wide as the grid.
 */
export function getGridCsvImportSizeWarning(
  gridSize: GridSize,
  file: Pick<File, 'size'>,
  csvColumnCount?: number,
): string | undefined {
  const fileCellCount = estimateCellCount(file.size)
  const addedCellCount = csvColumnCount
    ? (fileCellCount / csvColumnCount) *
      // A column only the file has may be added to the grid
      Math.max(gridSize.columnCount, csvColumnCount)
    : fileCellCount
  return couldExceedLimit(gridSize, addedCellCount)
    ? getSizeWarning(1)
    : undefined
}
