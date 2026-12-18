import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  ColumnTypeEnum,
  Row,
} from '@sage-bionetworks/synapse-types'
import { describe, expect, it } from 'vitest'
import {
  buildPartialRowSet,
  DOUBLE_ERROR,
  ENTITY_ID_ERROR,
  FILE_HANDLE_ID_ERROR,
  getCellValueKind,
  getEditableColumnNames,
  getEntityUpdateFailures,
  getMaximumListLengthError,
  getMaximumSizeError,
  getNewRowValues,
  getQueryResultColumns,
  INTEGER_ERROR,
  JSON_ARRAY_ERROR,
  RowEditColumn,
  validateCellValue,
} from './tableRowEdits'

const TABLE_ID = 'syn123'
const ALL_COLUMN_TYPES = Object.values(ColumnTypeEnum)
const column = (
  columnType: ColumnTypeEnum,
  rest: Partial<ColumnModel> = {},
): RowEditColumn => ({ name: 'col', columnType, ...rest })

describe('tableRowEdits', () => {
  describe('validateCellValue', () => {
    it.each(ALL_COLUMN_TYPES)('accepts a blank %s cell', columnType => {
      for (const blank of [null, undefined, '', '   ']) {
        expect(
          validateCellValue(
            column(columnType, { maximumSize: 1, maximumListLength: 1 }),
            blank,
          ),
        ).toBeUndefined()
      }
    })

    it.each(ALL_COLUMN_TYPES)('has a value kind for %s', columnType => {
      expect(getCellValueKind({ columnType })).toBeDefined()
    })

    const invalidValues: Partial<Record<ColumnTypeEnum, [string, string]>> = {
      [ColumnTypeEnum.INTEGER]: ['1.5', INTEGER_ERROR],
      [ColumnTypeEnum.DOUBLE]: ['abc', DOUBLE_ERROR],
      [ColumnTypeEnum.ENTITYID]: ['foo1', ENTITY_ID_ERROR],
      [ColumnTypeEnum.FILEHANDLEID]: ['fh1', FILE_HANDLE_ID_ERROR],
      [ColumnTypeEnum.STRING_LIST]: ['["a"', JSON_ARRAY_ERROR],
      [ColumnTypeEnum.INTEGER_LIST]: ['1', JSON_ARRAY_ERROR],
      [ColumnTypeEnum.BOOLEAN_LIST]: ['{}', JSON_ARRAY_ERROR],
      [ColumnTypeEnum.DATE_LIST]: ['x', JSON_ARRAY_ERROR],
      [ColumnTypeEnum.USERID_LIST]: ['x', JSON_ARRAY_ERROR],
      [ColumnTypeEnum.ENTITYID_LIST]: ['x', JSON_ARRAY_ERROR],
    }
    it.each(ALL_COLUMN_TYPES)('checks the form of a %s value', columnType => {
      const invalid = invalidValues[columnType]
      if (invalid) {
        expect(validateCellValue(column(columnType), invalid[0])).toBe(
          invalid[1],
        )
      } else {
        expect(
          validateCellValue(column(columnType), 'any text'),
        ).toBeUndefined()
      }
    })

    it('says a list must be a valid json array with a single space', () => {
      expect(JSON_ARRAY_ERROR).toBe('Must be a valid json array')
    })

    it.each([
      ['0', true],
      ['-12', true],
      ['+7', true],
      ['9223372036854775807', true],
      ['9223372036854775808', false],
      ['-9223372036854775809', false],
      [' 5', false],
      ['1e3', false],
    ])('checks INTEGER %s as a 64-bit integer', (value, isValid) => {
      expect(validateCellValue(column(ColumnTypeEnum.INTEGER), value)).toBe(
        isValid ? undefined : INTEGER_ERROR,
      )
    })

    it.each(['-1.234e-3', ' 1.5 ', '.5', '3.', 'NaN', 'Infinity', '2d'])(
      'accepts the DOUBLE %s',
      value => {
        expect(
          validateCellValue(column(ColumnTypeEnum.DOUBLE), value),
        ).toBeUndefined()
      },
    )

    it.each(['syn123', 'SYN123.4', '123', ' syn5 '])(
      'accepts the ENTITYID %s',
      value => {
        expect(
          validateCellValue(column(ColumnTypeEnum.ENTITYID), value),
        ).toBeUndefined()
      },
    )

    it('limits a STRING to its maximum size', () => {
      const stringColumn = column(ColumnTypeEnum.STRING, { maximumSize: 3 })
      expect(validateCellValue(stringColumn, 'abc')).toBeUndefined()
      expect(validateCellValue(stringColumn, 'abcd')).toBe(
        'Must be 3 characters or less',
      )
      expect(getMaximumSizeError(3)).toBe('Must be 3 characters or less')
    })

    it('does not limit large text', () => {
      expect(
        validateCellValue(
          column(ColumnTypeEnum.LARGETEXT, { maximumSize: 1 }),
          'long text',
        ),
      ).toBeUndefined()
    })

    it('accepts any single value of an enumerated column', () => {
      expect(
        validateCellValue(
          column(ColumnTypeEnum.INTEGER, { enumValues: ['1', '2'] }),
          'x',
        ),
      ).toBeUndefined()
    })

    it('limits a list to its maximum length and its items to the maximum size', () => {
      const listColumn = column(ColumnTypeEnum.STRING_LIST, {
        maximumListLength: 2,
        maximumSize: 2,
      })
      expect(validateCellValue(listColumn, '["a","bb"]')).toBeUndefined()
      expect(validateCellValue(listColumn, '["a","b","c"]')).toBe(
        'Must be 2 items or less',
      )
      expect(getMaximumListLengthError(2)).toBe('Must be 2 items or less')
      expect(validateCellValue(listColumn, '["abc"]')).toBe(
        getMaximumSizeError(2),
      )
    })
  })

  describe('getQueryResultColumns', () => {
    const a: ColumnModel = { id: '1', name: 'a', columnType: 'STRING' }
    const b: ColumnModel = { id: '2', name: 'b', columnType: 'INTEGER' }

    it('maps the select columns to the table columns, and a derived column to one without an id', () => {
      expect(
        getQueryResultColumns(
          [
            { id: '2', name: 'b', columnType: 'INTEGER' },
            { name: 'COUNT(*)', columnType: 'INTEGER' },
          ],
          [a, b],
        ),
      ).toEqual([b, { name: 'COUNT(*)', columnType: 'INTEGER' }])
    })

    it('uses the table columns without select columns', () => {
      expect(getQueryResultColumns(undefined, [a, b])).toEqual([a, b])
      expect(getQueryResultColumns([], [a])).toEqual([a])
    })
  })

  describe('getEditableColumnNames', () => {
    const columns = [
      column(ColumnTypeEnum.ENTITYID, { name: 'id' }),
      column(ColumnTypeEnum.STRING, { name: 'species' }),
    ]
    const defaults = [{ name: 'id' }, { name: 'etag' }]

    it("leaves out a view's default columns", () => {
      expect(
        getEditableColumnNames(EntityType.entityview, columns, defaults),
      ).toEqual(new Set(['species']))
    })

    it("edits each of a table's columns", () => {
      expect(
        getEditableColumnNames(EntityType.table, columns, defaults),
      ).toEqual(new Set(['id', 'species']))
    })
  })

  it('starts a new row with the default values', () => {
    expect(
      getNewRowValues([
        column(ColumnTypeEnum.STRING, { defaultValue: 'x' }),
        column(ColumnTypeEnum.INTEGER),
      ]),
    ).toEqual(['x', null])
  })

  describe('buildPartialRowSet', () => {
    const columns: RowEditColumn[] = [
      { id: '10', name: 'a', columnType: 'STRING' },
      { id: '11', name: 'b', columnType: 'STRING' },
      { name: 'derived', columnType: 'STRING' },
    ]
    const originalRows: Row[] = [
      { rowId: 1, versionNumber: 3, etag: 'e1', values: ['a1', 'b1', 'd'] },
      { rowId: 2, versionNumber: 3, etag: 'e2', values: ['a2', null, 'd'] },
      { rowId: 3, versionNumber: 3, values: ['a3', 'b3', 'd'] },
    ]

    it('is empty when nothing changed, treating blank cells as no value', () => {
      expect(
        buildPartialRowSet(
          TABLE_ID,
          originalRows,
          [
            { ...originalRows[0] },
            { ...originalRows[1], values: ['a2', '  ', 'd'] },
            { ...originalRows[2] },
          ],
          columns,
        ),
      ).toEqual({
        concreteType: 'org.sagebionetworks.repo.model.table.PartialRowSet',
        tableId: TABLE_ID,
        rows: [],
      })
    })

    it('deletes the rows removed, sends the changed cells with the etag, and every cell of a new row', () => {
      const { rows } = buildPartialRowSet(
        TABLE_ID,
        originalRows,
        [
          { ...originalRows[0], values: ['a1', '', 'changed derived'] },
          { ...originalRows[1], values: ['A2', 'B2', 'd'] },
          { values: ['new', '', 'x'] },
        ],
        columns,
      )
      expect(rows).toEqual([
        { rowId: 3 },
        { rowId: 1, etag: 'e1', values: { '11': null } },
        { rowId: 2, etag: 'e2', values: { '10': 'A2', '11': 'B2' } },
        { values: { '10': 'new', '11': null } },
      ])
    })

    it('rejects an edited row that is not one of the original rows', () => {
      expect(() =>
        buildPartialRowSet(
          TABLE_ID,
          originalRows,
          [{ rowId: 99, values: ['a', 'b', 'c'] }],
          columns,
        ),
      ).toThrow()
    })
  })

  it('lists the entities a view could not update', () => {
    expect(
      getEntityUpdateFailures({
        concreteType:
          'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse',
        results: [
          {
            concreteType:
              'org.sagebionetworks.repo.model.table.EntityUpdateResults',
            updateResults: [
              { entityId: 'syn1' },
              {
                entityId: 'syn2',
                failureCode: 'CONCURRENT_UPDATE',
                failureMessage: 'Changed',
              },
            ],
          },
        ],
      }),
    ).toEqual([
      {
        entityId: 'syn2',
        failureCode: 'CONCURRENT_UPDATE',
        failureMessage: 'Changed',
      },
    ])
  })
})
