import { describe, expect, it } from 'vitest'
import {
  guessApiTableColumnRenderer,
  parseApiTableColumns,
} from './apiTableColumnConfigs'

describe('guessApiTableColumnRenderer', () => {
  it.each([
    ['createdByPrincipalId', 'userid'],
    ['modifiedByPrincipalId', 'userid'],
    ['userId', 'userid'],
    ['submitterId', 'userid'],
    ['createdOn', 'epochdate'],
    ['modifiedOn', 'epochdate'],
    ['entityId', 'synapseid'],
    ['parentId', 'synapseid'],
    ['cancelControl', 'cancelcontrol'],
    ['ENTITYID', 'synapseid'],
    ['name', 'none'],
    ['constructor', 'none'],
  ])('guesses %s is rendered as %s', (columnName, renderer) => {
    expect(guessApiTableColumnRenderer(columnName)).toBe(renderer)
  })
})

describe('parseApiTableColumns', () => {
  it.each([
    ['none,A,a;,asc', 'ASC'],
    ['none,A,a;,Desc', 'DESC'],
    ['none,A,a;', 'NONE'],
  ])('reads the sort of %s as %s', (columnConfig, sort) => {
    expect(
      parseApiTableColumns({ columnConfig0: columnConfig }).columns,
    ).toEqual([expect.objectContaining({ sort })])
  })

  it('stops at a sort it does not know, keeping the columns before it', () => {
    expect(
      parseApiTableColumns({
        columnConfig0: 'none,A,a;,NONE',
        columnConfig1: 'none,B,b;,up',
        columnConfig2: 'none,C,c;,NONE',
      }),
    ).toEqual({
      columns: [expect.objectContaining({ displayName: 'A' })],
      error: 'columnConfig1: Unknown sort "up".',
    })
  })

  it('reads the column names, display name and renderer', () => {
    expect(
      parseApiTableColumns({ columnConfig0: 'userid,v1%2E0,a;b;,NONE,2' })
        .columns,
    ).toEqual([
      expect.objectContaining({
        renderer: 'userid',
        displayName: 'v1.0',
        columnNames: 'a, b',
      }),
    ])
  })
})
