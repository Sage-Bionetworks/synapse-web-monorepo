import {
  getGridCellUsage,
  GRID_CELL_LIMIT,
  GridCellUsageLevel,
  GridSize,
} from '@/components/DataGrid/utils/gridCellUsage'
import LinearProgress, {
  LinearProgressProps,
} from '@mui/material/LinearProgress'
import Tooltip from '@mui/material/Tooltip'
import {
  AddRowsComponentProps,
  createAddRowsComponent,
} from '@sage-bionetworks/react-datasheet-grid'
import '@sage-bionetworks/react-datasheet-grid/dist/style.css'
import classNames from 'classnames'
import styles from './GridFooter.module.scss'

export const CELLS_USED_LABEL = 'Cells Used'
export const ADD_ROWS_UNIT_LABEL = 'more rows at the bottom'

const AddRows = createAddRowsComponent({ unit: ADD_ROWS_UNIT_LABEL })

const CELL_USAGE_BAR_COLOR: Record<
  GridCellUsageLevel,
  LinearProgressProps['color']
> = {
  normal: 'primary',
  high: 'warning',
  nearLimit: 'error',
}

export type GridFooterProps = GridSize & {
  /** Adds rows to the bottom of the grid. Without it, the footer has no control to add rows. */
  addRows?: AddRowsComponentProps['addRows']
}

/**
 * The bar below the grid. It shows the grid's size and how much of `GRID_CELL_LIMIT` it uses, with
 * the details in a tooltip, and the control that adds rows.
 */
export default function GridFooter({
  rowCount,
  columnCount,
  addRows,
}: GridFooterProps) {
  const { cellCount, percentUsed, level } = getGridCellUsage({
    rowCount,
    columnCount,
  })

  return (
    <div className={styles.footer}>
      <span className={styles.section}>Rows: {rowCount.toLocaleString()}</span>
      <Tooltip
        // The details describe the button, which keeps its own name
        describeChild
        title={
          <>
            <div>Total Rows: {rowCount.toLocaleString()}</div>
            <div>Columns: {columnCount.toLocaleString()}</div>
            <div>
              Total Cells: {cellCount.toLocaleString()} /{' '}
              {GRID_CELL_LIMIT.toLocaleString()}
            </div>
          </>
        }
      >
        {/* A button, so keyboard users can reach the tooltip */}
        <button
          type="button"
          className={classNames(styles.section, styles.cellUsage)}
        >
          {CELLS_USED_LABEL} ({percentUsed}%)
          <LinearProgress
            className={styles.cellUsageBar}
            variant="determinate"
            value={Math.min(percentUsed, 100)}
            color={CELL_USAGE_BAR_COLOR[level]}
            // The label gives the percent, and the bar's value would repeat it in the button's name
            aria-hidden
          />
        </button>
      </Tooltip>
      {addRows && (
        <span className={styles.section}>
          <AddRows addRows={addRows} />
        </span>
      )}
    </div>
  )
}
