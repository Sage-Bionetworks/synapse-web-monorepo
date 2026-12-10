import { GridSize } from '@/components/DataGrid/utils/gridCellUsage'
import { AddRowsComponentProps } from '@sage-bionetworks/react-datasheet-grid'
import { createContext, useContext } from 'react'
import GridFooter from './GridFooter'

/**
 * The size of the grid that react-datasheet-grid renders. Its footer components read the size from
 * here: the grid takes them as component types, so passing the size as props would make a new type,
 * and a remount, on every change.
 */
export const GridSizeContext = createContext<GridSize>({
  rowCount: 0,
  columnCount: 0,
})

/** react-datasheet-grid's `addRowsComponent`, for a grid whose rows can be added */
export function DataSheetGridFooter({
  addRows,
}: Partial<AddRowsComponentProps>) {
  return <GridFooter {...useContext(GridSizeContext)} addRows={addRows} />
}

/** react-datasheet-grid's `addRowsComponent`, for a grid whose rows can't be added */
export function ReadOnlyDataSheetGridFooter() {
  // The grid passes `addRows` to every `addRowsComponent`
  return <DataSheetGridFooter />
}
