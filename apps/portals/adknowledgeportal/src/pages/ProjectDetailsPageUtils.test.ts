import {
  ColumnMultiValueFunction,
  ColumnSingleValueFilterOperator,
} from '@sage-bionetworks/synapse-types'
import { describe, expect, it } from 'vitest'
import {
  getProjectResourceGrantPatterns,
  getProjectSql,
  getResourceQuery,
} from './ProjectDetailsPageUtils'

function wholeValuePatterns(award: string) {
  return [award, `% ${award}`, `${award} %`, `% ${award} %`]
}

describe('getProjectResourceGrantPatterns', () => {
  it("matches a single-award project's Grant Number as a substring", () => {
    expect(
      getProjectResourceGrantPatterns('U01AG046161', 'U01AG046161'),
    ).toEqual(['%U01AG046161%'])
  })

  it("matches a sub-project's synthetic Grant Number rather than the award it shares with its siblings", () => {
    expect(
      getProjectResourceGrantPatterns('U19AG063744_5742', 'U19AG063744'),
    ).toEqual(['%U19AG063744_5742%'])
  })

  it('trims a whitespace-padded Grant Number', () => {
    expect(
      getProjectResourceGrantPatterns('R01AG061800 ', 'R01AG061800 '),
    ).toEqual(['%R01AG061800%'])
  })

  it('matches each award of a project that groups several awards, ignoring its comma-separated Grant Number', () => {
    expect(
      getProjectResourceGrantPatterns(
        'U01AG088673, U01AG088679',
        'U01AG088673, U01AG088679',
      ),
    ).toEqual([
      ...wholeValuePatterns('U01AG088673'),
      ...wholeValuePatterns('U01AG088679'),
    ])
  })

  it('does not match the sub-project keys under a grouped award', () => {
    const patterns = getProjectResourceGrantPatterns(
      'R01AG046171, U19AG063744',
      'R01AG046171,U19AG063744',
    )
    expect(patterns).not.toContain('%U19AG063744%')
    expect(patterns).toEqual([
      ...wholeValuePatterns('R01AG046171'),
      ...wholeValuePatterns('U19AG063744'),
    ])
  })

  it('trims and de-duplicates the awards in Grant (s)', () => {
    expect(
      getProjectResourceGrantPatterns(
        null,
        ' U01AG088667,U01AG088667, U01AG088662',
      ),
    ).toEqual([
      ...wholeValuePatterns('U01AG088667'),
      ...wholeValuePatterns('U01AG088662'),
    ])
  })

  it('matches the award of a project with no Grant Number', () => {
    expect(getProjectResourceGrantPatterns(null, 'U01AG088673')).toEqual(
      wholeValuePatterns('U01AG088673'),
    )
  })
})

describe('getResourceQuery', () => {
  const grantPatterns = ['%U01AG046161%']

  it('filters a STRING_LIST grant column item by item with HAS_LIKE', () => {
    const query = getResourceQuery(
      'SELECT * FROM syn1',
      { name: 'grant', isList: true },
      grantPatterns,
    )
    expect(query.additionalFilters).toEqual([
      expect.objectContaining({
        columnName: 'grant',
        function: ColumnMultiValueFunction.HAS_LIKE,
        values: grantPatterns,
      }),
    ])
  })

  it('filters a STRING grant column with LIKE', () => {
    const query = getResourceQuery(
      'SELECT * FROM syn1',
      { name: 'grant', isList: false },
      grantPatterns,
    )
    expect(query.additionalFilters).toEqual([
      expect.objectContaining({
        columnName: 'grant',
        operator: ColumnSingleValueFilterOperator.LIKE,
        values: grantPatterns,
      }),
    ])
  })
})

describe('getProjectSql', () => {
  it('finds a project by its Grant Number or one of its Grant (s) awards, preferring an exact Grant Number', () => {
    const sql = getProjectSql(' U01AG088673 ')
    expect(sql).toContain(
      `WHERE "Grant Number" LIKE '%U01AG088673%' OR "Grant (s)" HAS_LIKE ('%U01AG088673%')`,
    )
    expect(sql).toContain(
      `ORDER BY CASE WHEN "Grant Number" = 'U01AG088673' THEN 0 ELSE 1 END`,
    )
  })

  it('escapes quotes in the requested grant', () => {
    expect(getProjectSql("x' OR 'a'='a")).toContain(
      `"Grant Number" = 'x'' OR ''a''=''a'`,
    )
  })
})
