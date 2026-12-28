import {
  GRID_CELL_LIMIT,
  GridCellUsageLevel,
  GridSize,
  HIGH_CELL_USAGE_PERCENT,
  NEAR_LIMIT_CELL_USAGE_PERCENT,
} from '@/components/DataGrid/utils/gridCellUsage'
import { SynapseToastContainer } from '@/components/ToastMessage/ToastMessage'
import { stubMatchMedia } from '@/testutils/stubMatchMedia'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import { toast } from 'react-hot-toast'
import {
  getNearCellLimitWarningMessage,
  getNearCellLimitWarningState,
  NEAR_CELL_LIMIT_WARNING_TITLE,
  useNearCellLimitWarning,
} from './useNearCellLimitWarning'

describe('getNearCellLimitWarningState', () => {
  it.each<[GridCellUsageLevel, GridCellUsageLevel, boolean]>([
    ['normal', 'normal', false],
    ['normal', 'high', false],
    ['normal', 'nearLimit', true],
    ['high', 'normal', false],
    ['high', 'high', false],
    ['high', 'nearLimit', true],
    ['nearLimit', 'normal', false],
    ['nearLimit', 'high', false],
    ['nearLimit', 'nearLimit', false],
  ])(
    'for a loaded grid that goes from %s to %s, warns: %s',
    (lastLevel, level, shouldWarn) => {
      expect(getNearCellLimitWarningState(lastLevel, level, true)).toEqual({
        lastLevel: level,
        shouldWarn,
      })
    },
  )

  it.each<GridCellUsageLevel>(['normal', 'high', 'nearLimit'])(
    'does not warn about the level a grid opens at (%s)',
    level => {
      expect(getNearCellLimitWarningState(null, level, true)).toEqual({
        lastLevel: level,
        shouldWarn: false,
      })
    },
  )

  it.each<GridCellUsageLevel>(['normal', 'high', 'nearLimit'])(
    'forgets the last level, and does not warn, while the grid has not loaded (%s)',
    level => {
      expect(getNearCellLimitWarningState('high', level, false)).toEqual({
        lastLevel: null,
        shouldWarn: false,
      })
    },
  )
})

describe('getNearCellLimitWarningMessage', () => {
  it('names the cell count and the limit', () => {
    expect(getNearCellLimitWarningMessage(910_000)).toBe(
      `This grid has ${(910_000).toLocaleString()} cells and is nearing the 1 million cell limit. You can keep adding data, but very large grids may become slow or unstable.`,
    )
  })
})

const COLUMN_COUNT = 10

/** A grid that uses `percent` of the cell limit, with more cells than rows */
function gridAtPercent(percent: number): GridSize {
  return {
    rowCount: (percent * GRID_CELL_LIMIT) / 100 / COLUMN_COUNT,
    columnCount: COLUMN_COUNT,
  }
}

const BELOW_NEAR_LIMIT = gridAtPercent(HIGH_CELL_USAGE_PERCENT)
const NEAR_LIMIT = gridAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 1)
const FURTHER_NEAR_LIMIT = gridAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 2)

// A dismissed toast stays in the page for its exit animation, about a second
const TOAST_REMOVAL_TIMEOUT_MS = 3000

type GridState = { size: GridSize; isLoaded: boolean }

function NearCellLimitWarningHarness({ size, isLoaded }: GridState) {
  useNearCellLimitWarning(size, isLoaded)
  return null
}

/** The page's toasts, and the grid, when it's mounted */
function Page({ grid }: { grid: GridState | null }) {
  return (
    <>
      <SynapseToastContainer />
      {grid && <NearCellLimitWarningHarness {...grid} />}
    </>
  )
}

function renderHarness(size: GridSize, isLoaded = true) {
  const { rerender } = render(<Page grid={{ size, isLoaded }} />, {
    wrapper: createWrapper(),
  })
  return {
    changeTo: (nextSize: GridSize, nextIsLoaded = isLoaded) =>
      rerender(<Page grid={{ size: nextSize, isLoaded: nextIsLoaded }} />),
    unmountHarness: () => rerender(<Page grid={null} />),
  }
}

function queryWarning() {
  return screen.queryByText(NEAR_CELL_LIMIT_WARNING_TITLE)
}

describe('useNearCellLimitWarning', () => {
  beforeEach(() => {
    stubMatchMedia()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // Toasts live in a module-level store, so one test's toast would otherwise show in the next
    toast.remove()
  })

  it("warns, with the grid's cell count and a close button, when a change takes the grid near the limit", async () => {
    const { changeTo } = renderHarness(BELOW_NEAR_LIMIT)

    changeTo(NEAR_LIMIT)

    const title = await screen.findByText(NEAR_CELL_LIMIT_WARNING_TITLE)
    const warning = title.closest<HTMLElement>('.FullWidthAlert')!
    expect(warning).toHaveTextContent(
      getNearCellLimitWarningMessage(
        NEAR_LIMIT.rowCount * NEAR_LIMIT.columnCount,
      ),
    )
    expect(
      within(warning).getByRole('button', { name: 'Close' }),
    ).toBeInTheDocument()
  })

  it('does not warn about a grid that opens near the limit, or when it grows from there', () => {
    const { changeTo } = renderHarness(BELOW_NEAR_LIMIT, false)

    // The grid's data arrives while it loads
    changeTo(NEAR_LIMIT, false)
    changeTo(NEAR_LIMIT, true)
    changeTo(FURTHER_NEAR_LIMIT, true)

    expect(queryWarning()).not.toBeInTheDocument()
  })

  it('replaces the last warning when the grid goes near the limit again', async () => {
    const { changeTo } = renderHarness(BELOW_NEAR_LIMIT)
    changeTo(NEAR_LIMIT)
    await screen.findByText(NEAR_CELL_LIMIT_WARNING_TITLE)

    changeTo(BELOW_NEAR_LIMIT)
    changeTo(NEAR_LIMIT)

    await waitFor(
      () =>
        expect(screen.getAllByText(NEAR_CELL_LIMIT_WARNING_TITLE)).toHaveLength(
          1,
        ),
      { timeout: TOAST_REMOVAL_TIMEOUT_MS },
    )
  })

  it('closes the warning when the grid unloads, as it does when another session loads', async () => {
    const { changeTo } = renderHarness(BELOW_NEAR_LIMIT)
    changeTo(NEAR_LIMIT)
    await screen.findByText(NEAR_CELL_LIMIT_WARNING_TITLE)

    changeTo(NEAR_LIMIT, false)

    await waitForElementToBeRemoved(queryWarning, {
      timeout: TOAST_REMOVAL_TIMEOUT_MS,
    })
    expect(queryWarning()).not.toBeInTheDocument()
  })

  it('closes the warning when the grid unmounts', async () => {
    const { changeTo, unmountHarness } = renderHarness(BELOW_NEAR_LIMIT)
    changeTo(NEAR_LIMIT)
    await screen.findByText(NEAR_CELL_LIMIT_WARNING_TITLE)

    unmountHarness()

    await waitForElementToBeRemoved(queryWarning, {
      timeout: TOAST_REMOVAL_TIMEOUT_MS,
    })
    expect(queryWarning()).not.toBeInTheDocument()
  })
})
