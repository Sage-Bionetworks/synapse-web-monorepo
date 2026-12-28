import { GRID_CELL_LIMIT, GridSize } from './gridCellUsage'
import {
  ESTIMATED_BYTES_PER_TABLE_CELL,
  FileNameTypeAndSize,
  getGridCsvImportSizeWarning,
  getGridUploadSizeWarning,
  GRID_CELL_LIMIT_ADVICE,
} from './gridUploadSizeWarning'

const COLUMN_COUNT = 10
const EMPTY_GRID: GridSize = { rowCount: 0, columnCount: COLUMN_COUNT }

/** A grid holding `cellCount` cells, with more cells than rows */
function gridOf(cellCount: number): GridSize {
  return { rowCount: cellCount / COLUMN_COUNT, columnCount: COLUMN_COUNT }
}

/** A CSV file whose size is estimated to hold `cellCount` cells */
function csvOf(cellCount: number): FileNameTypeAndSize {
  return {
    name: 'rows.csv',
    type: 'text/csv',
    size: cellCount * ESTIMATED_BYTES_PER_TABLE_CELL,
  }
}

/** A PDF as large as a CSV holding `cellCount` cells */
function pdfOf(cellCount: number): FileNameTypeAndSize {
  return { ...csvOf(cellCount), name: 'paper.pdf', type: 'application/pdf' }
}

const ONE_FILE_WARNING =
  'Based on its size, this file could produce a grid with more than 1 million cells. You can continue, but grids this large may become slow or unstable.'
const FILES_WARNING =
  'Based on their size, these files could produce a grid with more than 1 million cells. You can continue, but grids this large may become slow or unstable.'

describe('GRID_CELL_LIMIT_ADVICE', () => {
  it('names the limit', () => {
    expect(GRID_CELL_LIMIT_ADVICE).toBe(
      'Grids work best under 1 million total cells. Larger grids may become slow or unstable.',
    )
  })
})

describe('getGridUploadSizeWarning', () => {
  it('warns about a CSV of more than 50 MB for an empty grid, about a million cells', () => {
    const csvOfBytes = (size: number) => ({ ...csvOf(0), size })

    expect(getGridUploadSizeWarning(EMPTY_GRID, [csvOfBytes(50_000_001)])).toBe(
      ONE_FILE_WARNING,
    )
    expect(
      getGridUploadSizeWarning(EMPTY_GRID, [csvOfBytes(50_000_000)]),
    ).toBeUndefined()
  })

  it('warns about a small CSV that could take a nearly full grid past the limit', () => {
    const nearlyFullGrid = gridOf(GRID_CELL_LIMIT - 100)

    expect(getGridUploadSizeWarning(nearlyFullGrid, [csvOf(101)])).toBe(
      ONE_FILE_WARNING,
    )
    expect(
      getGridUploadSizeWarning(nearlyFullGrid, [csvOf(100)]),
    ).toBeUndefined()
  })

  it('counts TSV files as tables', () => {
    const tsv = {
      ...csvOf(GRID_CELL_LIMIT + 1),
      name: 'rows.tsv',
      type: 'text/tab-separated-values',
    }

    expect(getGridUploadSizeWarning(EMPTY_GRID, [tsv])).toBe(ONE_FILE_WARNING)
  })

  it('counts a CSV that the browser reports without a type, by its name', () => {
    const untypedCsv = { ...csvOf(GRID_CELL_LIMIT + 1), type: '' }

    expect(getGridUploadSizeWarning(EMPTY_GRID, [untypedCsv])).toBe(
      ONE_FILE_WARNING,
    )
  })

  it.each([
    ['a PDF', 'paper.pdf', 'application/pdf'],
    ['a text file', 'notes.txt', 'text/plain'],
    ['a JSON file', 'data.json', 'application/json'],
    ['an untyped file with no table extension', 'blob.bin', ''],
  ])("ignores %s, whose rows don't become grid rows", (_kind, name, type) => {
    const file = { name, type, size: csvOf(GRID_CELL_LIMIT * 2).size }

    expect(getGridUploadSizeWarning(EMPTY_GRID, [file])).toBeUndefined()
  })

  it('leaves other files out of the estimate and out of the wording', () => {
    const bigPdf = pdfOf(GRID_CELL_LIMIT)

    expect(
      getGridUploadSizeWarning(EMPTY_GRID, [csvOf(GRID_CELL_LIMIT), bigPdf]),
    ).toBeUndefined()
    expect(
      getGridUploadSizeWarning(EMPTY_GRID, [
        csvOf(GRID_CELL_LIMIT + 1),
        bigPdf,
      ]),
    ).toBe(ONE_FILE_WARNING)
  })

  it('adds up the table files, and warns about them together', () => {
    const halfTheLimit = csvOf(GRID_CELL_LIMIT / 2)

    expect(
      getGridUploadSizeWarning(EMPTY_GRID, [
        halfTheLimit,
        halfTheLimit,
        csvOf(1),
      ]),
    ).toBe(FILES_WARNING)
  })

  it('does not warn about table files when there are none, even for a grid over the limit', () => {
    expect(
      getGridUploadSizeWarning(gridOf(GRID_CELL_LIMIT * 2), [pdfOf(1)]),
    ).toBeUndefined()
  })

  it('does not warn with no files', () => {
    expect(
      getGridUploadSizeWarning(gridOf(GRID_CELL_LIMIT * 2), []),
    ).toBeUndefined()
  })
})

describe('getGridCsvImportSizeWarning', () => {
  /** A file of any type whose size is estimated to hold `cellCount` cells */
  function fileOf(cellCount: number) {
    return { size: cellCount * ESTIMATED_BYTES_PER_TABLE_CELL }
  }

  it("counts the file's own cells until its columns are known", () => {
    const nearlyFullGrid = gridOf(GRID_CELL_LIMIT - 100)

    expect(getGridCsvImportSizeWarning(nearlyFullGrid, fileOf(101))).toBe(
      ONE_FILE_WARNING,
    )
    expect(
      getGridCsvImportSizeWarning(nearlyFullGrid, fileOf(100)),
    ).toBeUndefined()
  })

  it("counts each of a narrow file's rows at the grid's width, once its columns are known", () => {
    // 10 columns, so a 2-column file's rows each take 5 times their own cells
    const halfFullGrid = gridOf(GRID_CELL_LIMIT / 2)
    // Its own cells would fit, but at the grid's width a 2-column file's rows would not
    const file = fileOf(110_000)

    expect(getGridCsvImportSizeWarning(halfFullGrid, file)).toBeUndefined()
    expect(getGridCsvImportSizeWarning(halfFullGrid, file, 2)).toBe(
      ONE_FILE_WARNING,
    )
    expect(getGridCsvImportSizeWarning(halfFullGrid, file, 5)).toBeUndefined()
  })

  it('counts a file wider than the grid at its own width, since its extra columns may be added', () => {
    const grid = gridOf(GRID_CELL_LIMIT - 100)

    expect(getGridCsvImportSizeWarning(grid, fileOf(101), 40)).toBe(
      ONE_FILE_WARNING,
    )
    expect(getGridCsvImportSizeWarning(grid, fileOf(100), 40)).toBeUndefined()
  })
})
