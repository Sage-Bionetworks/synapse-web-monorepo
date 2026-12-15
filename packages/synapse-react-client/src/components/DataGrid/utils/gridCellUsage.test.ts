import {
  getGridCellUsage,
  getGridSize,
  GRID_CELL_LIMIT,
  GRID_CELL_LIMIT_LABEL,
  GridCellUsageLevel,
  HIGH_CELL_USAGE_PERCENT,
  NEAR_LIMIT_CELL_USAGE_PERCENT,
} from './gridCellUsage'

describe('GRID_CELL_LIMIT_LABEL', () => {
  it('names the limit in words, as copy about it does', () => {
    expect(GRID_CELL_LIMIT_LABEL).toBe('1 million')
  })
})

describe('getGridSize', () => {
  it('counts every named column in the model', () => {
    expect(getGridSize(4, ['name', 'age', 'species'])).toEqual({
      rowCount: 4,
      columnCount: 3,
    })
  })

  it('leaves out column slots that have no name', () => {
    // The model reports a slot whose name hasn't arrived as empty, and an unset slot as undefined
    const columnNames = [
      'name',
      '',
      'species',
      undefined,
      'notes',
    ] as unknown as string[]

    expect(getGridSize(4, columnNames).columnCount).toBe(3)
  })
})

/** The usage of a one-column grid holding `cellCount` cells */
function getUsageOfCellCount(cellCount: number) {
  return getGridCellUsage({ rowCount: cellCount, columnCount: 1 })
}

/** The number of cells that is exactly `percent` of the limit */
function cellsAtPercent(percent: number) {
  return (percent * GRID_CELL_LIMIT) / 100
}

describe('getGridCellUsage', () => {
  it('counts one cell per row in each column', () => {
    expect(getGridCellUsage({ rowCount: 100_025, columnCount: 9 })).toEqual({
      cellCount: 900_225,
      percentUsed: 90,
      level: 'high',
    })
  })

  // Every whole percent up to twice the limit, which includes the counts where dividing first
  // lands just below the percent, such as 29%
  it.each(Array.from({ length: 201 }, (_, percent) => percent))(
    'reports exactly %i% of the limit as that percent',
    percent => {
      expect(getUsageOfCellCount(cellsAtPercent(percent)).percentUsed).toBe(
        percent,
      )
    },
  )

  it('rounds down, so a grid one cell below the limit is at 99%', () => {
    expect(getUsageOfCellCount(GRID_CELL_LIMIT - 1).percentUsed).toBe(99)
  })

  it.each<[string, number, GridCellUsageLevel]>([
    ['an empty grid', 0, 'normal'],
    [
      'a grid one cell below high usage',
      cellsAtPercent(HIGH_CELL_USAGE_PERCENT) - 1,
      'normal',
    ],
    ['a grid at high usage', cellsAtPercent(HIGH_CELL_USAGE_PERCENT), 'high'],
    [
      'a grid whose percent rounds down to the near-limit percent',
      cellsAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 1) - 1,
      'high',
    ],
    [
      'a grid one whole percent above the near-limit percent',
      cellsAtPercent(NEAR_LIMIT_CELL_USAGE_PERCENT + 1),
      'nearLimit',
    ],
    ['a grid over the limit', GRID_CELL_LIMIT * 2, 'nearLimit'],
  ])('rates %s as %s', (_description, cellCount, level) => {
    expect(getUsageOfCellCount(cellCount).level).toBe(level)
  })

  it('reports a grid with no columns as empty', () => {
    expect(getGridCellUsage({ rowCount: 500, columnCount: 0 })).toEqual({
      cellCount: 0,
      percentUsed: 0,
      level: 'normal',
    })
  })
})
