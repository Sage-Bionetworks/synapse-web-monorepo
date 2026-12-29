import { ColumnModel, ColumnTypeEnum } from '@sage-bionetworks/synapse-types'
import { getSearchColumns, resolveSearchColumn } from './SearchColumns'

function column(name: string, columnType: ColumnTypeEnum): ColumnModel {
  return { name, columnType } as ColumnModel
}

const columnModels = [
  column('name', ColumnTypeEnum.STRING),
  column('createdOn', ColumnTypeEnum.DATE),
  column('organ', ColumnTypeEnum.STRING),
  column('tags', ColumnTypeEnum.STRING_LIST),
  column('file', ColumnTypeEnum.FILEHANDLEID),
  column('modifiedBy', ColumnTypeEnum.USERID),
]

describe('getSearchColumns', () => {
  it('offers every searchable column of the table when none are configured', () => {
    expect(getSearchColumns(undefined, columnModels, undefined)).toEqual([
      'name',
      'organ',
      'tags',
    ])
  })

  it('offers the configured columns in their configured order, without unsearchable or missing ones', () => {
    expect(
      getSearchColumns(
        ['organ', 'createdOn', 'missing', 'name'],
        columnModels,
        undefined,
      ),
    ).toEqual(['organ', 'name'])
  })

  it('leaves out the locked column', () => {
    const lockedColumn = { columnName: 'organ', value: 'brain' }
    expect(
      getSearchColumns(['organ', 'name'], columnModels, lockedColumn),
    ).toEqual(['name'])
    expect(getSearchColumns(undefined, columnModels, lockedColumn)).toEqual([
      'name',
      'tags',
    ])
  })

  it("offers the configured columns before the table's columns are known", () => {
    expect(
      getSearchColumns(['organ', 'name'], undefined, { columnName: 'name' }),
    ).toEqual(['organ'])
    expect(getSearchColumns(undefined, undefined, undefined)).toEqual([])
  })
})

describe('resolveSearchColumn', () => {
  it('searches the column the user picked', () => {
    expect(resolveSearchColumn('name', ['organ', 'name'])).toBe('name')
  })

  it('searches the first column offered when the user picked none', () => {
    expect(resolveSearchColumn('', ['organ', 'name'])).toBe('organ')
    expect(resolveSearchColumn('', [])).toBe('')
  })
})
