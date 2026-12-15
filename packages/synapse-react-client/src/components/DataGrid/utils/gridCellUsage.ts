import { getNamedColumnIndices } from './getNamedColumnIndices'

/** Grids larger than this may become slow or unstable */
export const GRID_CELL_LIMIT = 1_000_000

/** `GRID_CELL_LIMIT` in words ("1 million"), for copy about the limit */
export const GRID_CELL_LIMIT_LABEL = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  compactDisplay: 'long',
}).format(GRID_CELL_LIMIT)

/** The percent of `GRID_CELL_LIMIT` from which a grid's usage is high */
export const HIGH_CELL_USAGE_PERCENT = 75

/** The percent of `GRID_CELL_LIMIT` above which a grid is near the limit */
export const NEAR_LIMIT_CELL_USAGE_PERCENT = 90

export type GridSize = {
  rowCount: number
  columnCount: number
}

/**
 * The size of a grid with `rowCount` rows and the model's `columnNames`. Every named column counts,
 * including removed ones, which leave `columnOrder` but keep their cells in every row.
 */
export function getGridSize(rowCount: number, columnNames: string[]): GridSize {
  const columnIndices = columnNames.map((_name, index) => index)
  return {
    rowCount,
    columnCount: getNamedColumnIndices(columnNames, columnIndices).length,
  }
}

export type GridCellUsageLevel = 'normal' | 'high' | 'nearLimit'

export type GridCellUsage = {
  cellCount: number
  /**
   * `cellCount` as a whole percent of `GRID_CELL_LIMIT`, rounded down, so a grid is at 100% only
   * once it reaches the limit. Exceeds 100 for a grid over the limit.
   */
  percentUsed: number
  level: GridCellUsageLevel
}

// Rated on the rounded percent, so the level always agrees with the percent a user sees
function getCellUsageLevel(percentUsed: number): GridCellUsageLevel {
  if (percentUsed > NEAR_LIMIT_CELL_USAGE_PERCENT) {
    return 'nearLimit'
  }
  if (percentUsed >= HIGH_CELL_USAGE_PERCENT) {
    return 'high'
  }
  return 'normal'
}

/** How much of `GRID_CELL_LIMIT` a grid of this size uses */
export function getGridCellUsage({
  rowCount,
  columnCount,
}: GridSize): GridCellUsage {
  const cellCount = rowCount * columnCount
  // Multiplied before dividing, so the division of whole numbers can't land just below a whole
  // percent (0.29 * 100 is 28.999999999999996)
  const percentUsed = Math.floor((cellCount * 100) / GRID_CELL_LIMIT)
  return { cellCount, percentUsed, level: getCellUsageLevel(percentUsed) }
}
