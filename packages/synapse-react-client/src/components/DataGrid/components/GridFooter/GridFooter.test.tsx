import {
  GRID_CELL_LIMIT,
  HIGH_CELL_USAGE_PERCENT,
  NEAR_LIMIT_CELL_USAGE_PERCENT,
} from '@/components/DataGrid/utils/gridCellUsage'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GridFooter, {
  ADD_ROWS_UNIT_LABEL,
  CELLS_USED_LABEL,
  GridFooterProps,
} from './GridFooter'

// Over 1,000 rows, so the counts are shown with digit group separators
const ROW_COUNT = 100_025
const COLUMN_COUNT = 9
// 90.02% of the limit
const PERCENT_USED = 90
const CELLS_AGAINST_LIMIT = `${(ROW_COUNT * COLUMN_COUNT).toLocaleString()} / ${GRID_CELL_LIMIT.toLocaleString()}`

function renderFooter(props: Partial<GridFooterProps> = {}) {
  const user = userEvent.setup()
  render(
    <GridFooter rowCount={ROW_COUNT} columnCount={COLUMN_COUNT} {...props} />,
  )
  return { user }
}

/** The rows of a one-column grid that uses `percent` of the cell limit */
function rowsAtPercent(percent: number) {
  return (percent * GRID_CELL_LIMIT) / 100
}

function getCellUsage(percentUsed = PERCENT_USED) {
  return screen.getByRole('button', {
    name: `${CELLS_USED_LABEL} (${percentUsed}%)`,
  })
}

// Hidden from assistive technology, since the label gives the same percent
function getCellUsageBar() {
  return screen.getByRole('progressbar', { hidden: true })
}

describe('GridFooter', () => {
  it('shows the row count', () => {
    renderFooter()

    expect(
      screen.getByText(`Rows: ${ROW_COUNT.toLocaleString()}`),
    ).toBeInTheDocument()
  })

  it('shows the percent of the cell limit used, in its label and its bar', () => {
    renderFooter()

    expect(getCellUsage()).toBeInTheDocument()
    expect(getCellUsageBar()).toHaveAttribute(
      'aria-valuenow',
      String(PERCENT_USED),
    )
  })

  it('shows the percent above 100% for a grid over the limit, with a full bar', () => {
    renderFooter({ rowCount: rowsAtPercent(150), columnCount: 1 })

    expect(getCellUsage(150)).toBeInTheDocument()
    expect(getCellUsageBar()).toHaveAttribute('aria-valuenow', '100')
  })

  it.each([
    ['normal', 0, 'Primary'],
    ['high', HIGH_CELL_USAGE_PERCENT, 'Warning'],
    ['near the limit', NEAR_LIMIT_CELL_USAGE_PERCENT + 1, 'Error'],
  ])(
    'colors the bar of a grid whose usage is %s with the %s color',
    (_level, percent, color) => {
      renderFooter({ rowCount: rowsAtPercent(percent), columnCount: 1 })

      expect(getCellUsageBar()).toHaveClass(`MuiLinearProgress-color${color}`)
    },
  )

  it.each([
    [
      'hovered',
      (user: ReturnType<typeof userEvent.setup>) =>
        user.hover(getCellUsageBar()),
    ],
    [
      'focused with the keyboard',
      (user: ReturnType<typeof userEvent.setup>) => user.tab(),
    ],
  ])(
    'shows the rows, columns and cells against the limit when the cell usage is %s',
    async (_description, reveal) => {
      const { user } = renderFooter()

      await reveal(user)

      const tooltip = await screen.findByRole('tooltip')
      expect(tooltip).toHaveTextContent(
        `Total Rows: ${ROW_COUNT.toLocaleString()}`,
      )
      expect(tooltip).toHaveTextContent(`Columns: ${COLUMN_COUNT}`)
      expect(tooltip).toHaveTextContent(`Total Cells: ${CELLS_AGAINST_LIMIT}`)
    },
  )

  it('describes the cell usage with the tooltip, keeping its own name', async () => {
    const { user } = renderFooter()

    await user.tab()

    await screen.findByRole('tooltip')
    expect(getCellUsage()).toHaveAccessibleDescription(
      expect.stringContaining(`Total Cells: ${CELLS_AGAINST_LIMIT}`),
    )
  })

  it('adds the number of rows entered', async () => {
    const addRows = vi.fn()
    const { user } = renderFooter({ addRows })

    expect(screen.getByText(ADD_ROWS_UNIT_LABEL)).toBeInTheDocument()
    await user.clear(screen.getByRole('spinbutton'))
    await user.type(screen.getByRole('spinbutton'), '1000')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(addRows).toHaveBeenCalledWith(1000)
  })

  it('has no control to add rows without addRows', () => {
    renderFooter({ addRows: undefined })

    expect(
      screen.queryByRole('button', { name: 'Add' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  })
})
