import {
  GRID_CELL_LIMIT,
  HIGH_CELL_USAGE_PERCENT,
  NEAR_LIMIT_CELL_USAGE_PERCENT,
} from '@/components/DataGrid/utils/gridCellUsage'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import GridFooter from './GridFooter'

const COLUMN_COUNT = 9

/** The rows of a grid that uses `percent` of the cell limit */
function rowsAtPercent(percent: number) {
  return Math.ceil((percent * GRID_CELL_LIMIT) / 100 / COLUMN_COUNT)
}

const meta = {
  title: 'Components/DataGrid/GridFooter',
  component: GridFooter,
  args: { columnCount: COLUMN_COUNT, addRows: fn() },
} satisfies Meta<typeof GridFooter>
export default meta
type Story = StoryObj<typeof meta>

export const SmallGrid: Story = {
  args: { rowCount: 100 },
}

export const HighUsage: Story = {
  args: { rowCount: rowsAtPercent(HIGH_CELL_USAGE_PERCENT) },
}

export const NearLimit: Story = {
  args: { rowCount: rowsAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 1) },
}

export const OverLimit: Story = {
  args: { rowCount: rowsAtPercent(150) },
}

/** A view's rows can't be added */
export const ReadOnly: Story = {
  args: {
    rowCount: rowsAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 1),
    addRows: undefined,
  },
}
