import {
  GRID_CELL_LIMIT,
  GridSize,
} from '@/components/DataGrid/utils/gridCellUsage'

/** A small grid, far below the cell limit */
export const MOCK_GRID_SIZE: GridSize = { rowCount: 100, columnCount: 9 }

/** A grid at the cell limit, so any CSV could take it past the limit */
export const MOCK_GRID_SIZE_AT_CELL_LIMIT: GridSize = {
  rowCount: GRID_CELL_LIMIT,
  columnCount: 1,
}
