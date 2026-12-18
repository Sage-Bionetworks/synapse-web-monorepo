import { describe, expect, it } from 'vitest'
import {
  choosePlotColumns,
  readPlotQuery,
  writePlotQuery,
} from './plotWidgetQuery'

describe('readPlotQuery', () => {
  it.each([
    [
      'quoted columns and a WHERE clause',
      'select "a", "b", "c" from syn20 where a>2',
      { tableId: 'syn20', x: 'a', y: ['b', 'c'], advancedClause: 'where a>2' },
    ],
    [
      'a GROUP BY clause and a versioned table, whose version is dropped',
      'select a, b from syn20.3 group by a',
      { tableId: 'syn20', x: 'a', y: ['b'], advancedClause: 'group by a' },
    ],
    [
      'unquoted columns with spaces in their names',
      'SELECT my col, other col FROM SYN20',
      {
        tableId: 'syn20',
        x: 'my col',
        y: ['other col'],
        advancedClause: '',
      },
    ],
    [
      'a single column, which SynapseWebClient read as neither X nor Y',
      'select "a" from syn20',
      { tableId: 'syn20', x: undefined, y: [], advancedClause: '' },
    ],
  ])('reads %s', (_case, sql, expected) => {
    expect(readPlotQuery(sql)).toEqual(expected)
  })

  it('reads nothing from a missing query', () => {
    expect(readPlotQuery(undefined)).toEqual({ y: [], advancedClause: '' })
  })
})

describe('choosePlotColumns', () => {
  it('drops Y columns the table lacks and falls back to its first column for X', () => {
    expect(
      choosePlotColumns({ x: 'gone', y: ['b', 'zz'] }, ['a', 'b', 'c']),
    ).toEqual({ x: 'a', y: ['b'] })
  })

  it('keeps columns the table has', () => {
    expect(choosePlotColumns({ x: 'c', y: ['b'] }, ['a', 'b', 'c'])).toEqual({
      x: 'c',
      y: ['b'],
    })
  })
})

describe('writePlotQuery', () => {
  it('quotes every column and appends the advanced clause', () => {
    expect(
      writePlotQuery({
        tableId: 'syn20',
        x: 'a',
        y: ['b', 'c'],
        advancedClause: 'group by a',
      }),
    ).toBe('select "a", "b", "c" from syn20 group by a')
  })

  it('reads back what it writes', () => {
    const query = { tableId: 'syn20', x: 'a', y: ['b'], advancedClause: '' }
    expect(readPlotQuery(writePlotQuery(query))).toEqual(query)
  })
})
