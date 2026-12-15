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

function couldTableFilesExceedLimit(
  gridSize: GridSize,
  tableFiles: readonly FileNameTypeAndSize[],
) {
  if (tableFiles.length === 0) {
    return false
  }
  const tableBytes = tableFiles.reduce((total, file) => total + file.size, 0)
  const estimatedCellCount = tableBytes / ESTIMATED_BYTES_PER_TABLE_CELL
  return (
    getGridCellUsage(gridSize).cellCount + estimatedCellCount > GRID_CELL_LIMIT
  )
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
  if (!couldTableFilesExceedLimit(gridSize, tableFiles)) {
    return undefined
  }
  const subject =
    tableFiles.length === 1
      ? 'Based on its size, this file'
      : 'Based on their size, these files'
  return `${subject} could produce a grid with more than ${GRID_CELL_LIMIT_LABEL} cells. You can continue, but grids this large may become slow or unstable.`
}
