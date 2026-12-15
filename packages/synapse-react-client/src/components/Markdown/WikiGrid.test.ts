import {
  isWikiGridContainer,
  isWikiGridRow,
  parseWikiGridColumn,
  withoutWikiGridClasses,
} from './WikiGrid'

describe('WikiGrid', () => {
  it('recognizes rows and containers among other classes', () => {
    expect(isWikiGridRow('row highlight')).toBe(true)
    expect(isWikiGridRow('rows')).toBe(false)
    expect(isWikiGridRow(undefined)).toBe(false)
    expect(isWikiGridContainer('container-fluid')).toBe(true)
    expect(isWikiGridContainer('container')).toBe(false)
  })

  it('keeps classes MUI Grid does not replace', () => {
    expect(withoutWikiGridClasses('container-fluid highlight')).toBe(
      'highlight',
    )
    expect(withoutWikiGridClasses('row')).toBeUndefined()
  })

  it('spans the full width below the smallest breakpoint a column names', () => {
    expect(parseWikiGridColumn('col-sm-6')).toEqual({
      size: { xs: 12, sm: 6 },
      offset: {},
      className: undefined,
    })
  })

  it('reads sizes and offsets at every breakpoint', () => {
    expect(
      parseWikiGridColumn(
        'col-xs-12 col-sm-8 col-sm-offset-2 col-md-6 col-md-offset-3 col-lg-4 col-lg-offset-0 note',
      ),
    ).toEqual({
      size: { xs: 12, sm: 8, md: 6, lg: 4 },
      offset: { sm: 2, md: 3, lg: 0 },
      className: 'note',
    })
    expect(parseWikiGridColumn('col-xs-4')?.size).toEqual({ xs: 4 })
  })

  it('treats classes that are not Bootstrap 3 columns as ordinary classes', () => {
    expect(parseWikiGridColumn('col-sm-13')).toBeNull()
    expect(parseWikiGridColumn('col-sm-0')).toBeNull()
    expect(parseWikiGridColumn('col-xl-6 column')).toBeNull()
    expect(parseWikiGridColumn(undefined)).toBeNull()
  })
})
