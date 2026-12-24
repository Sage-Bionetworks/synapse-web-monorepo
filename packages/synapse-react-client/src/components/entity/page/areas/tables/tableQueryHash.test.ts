import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnSingleValueFilterOperator,
  Query,
} from '@sage-bionetworks/synapse-types'
import {
  decodeTableQueryHash,
  encodeTableQueryHash,
  getDefaultTableQuery,
  getQueryTargetPath,
  isSameTableQuery,
  TABLE_PAGE_SIZE,
  TABLE_QUERY_HASH_PREFIX,
} from './tableQueryHash'

const TABLE_ID = 'syn8192001'
const OTHER_ID = 'syn8192002'

const FACETED_QUERY: Query = {
  sql: `SELECT * FROM ${TABLE_ID}`,
  limit: TABLE_PAGE_SIZE,
  offset: 25,
  selectedFacets: [
    {
      concreteType:
        'org.sagebionetworks.repo.model.table.FacetColumnValuesRequest',
      columnName: 'species',
      facetValues: ['Homo sapiens'],
    },
  ],
}

describe('tableQueryHash', () => {
  it('queries every column of the table shown, with entity etags, from its first page', () => {
    expect(getDefaultTableQuery(TABLE_ID)).toEqual({
      sql: `SELECT * FROM ${TABLE_ID}`,
      includeEntityEtag: true,
      offset: 0,
      limit: TABLE_PAGE_SIZE,
    })
    expect(getDefaultTableQuery(TABLE_ID, 2).sql).toBe(
      `SELECT * FROM ${TABLE_ID}.2`,
    )
  })

  it('reads back the query it writes, including text outside Latin-1', () => {
    const query: Query = {
      ...FACETED_QUERY,
      additionalFilters: [
        {
          concreteType:
            'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
          columnName: 'name',
          operator: ColumnSingleValueFilterOperator.LIKE,
          values: ['café ☕'],
        },
      ],
    }
    const hash = encodeTableQueryHash(query)

    expect(hash.startsWith(TABLE_QUERY_HASH_PREFIX)).toBe(true)
    expect(decodeTableQueryHash(hash)).toEqual(query)
  })

  it("writes the token SynapseWebClient writes and reads SynapseWebClient's tokens", () => {
    const swcToken = btoa(JSON.stringify(FACETED_QUERY))

    expect(encodeTableQueryHash(FACETED_QUERY)).toBe(
      TABLE_QUERY_HASH_PREFIX + swcToken,
    )
    expect(decodeTableQueryHash(TABLE_QUERY_HASH_PREFIX + swcToken)).toEqual(
      FACETED_QUERY,
    )
    // A browser may escape the token's padding
    expect(
      decodeTableQueryHash(
        TABLE_QUERY_HASH_PREFIX + swcToken.replaceAll('=', '%3D'),
      ),
    ).toEqual(FACETED_QUERY)
  })

  it('reads SynapseWebClient tokens of Latin-1 text that is not UTF-8', () => {
    const query = { sql: `SELECT * FROM ${TABLE_ID} WHERE n = "café"` }
    expect(
      decodeTableQueryHash(
        TABLE_QUERY_HASH_PREFIX + btoa(JSON.stringify(query)),
      ),
    ).toEqual(query)
  })

  it.each([
    ['no hash', ''],
    ['another hash', '#section'],
    ['a token that is not base64', `${TABLE_QUERY_HASH_PREFIX}%%%`],
    ['a token that is not JSON', `${TABLE_QUERY_HASH_PREFIX}${btoa('{sql')}`],
    [
      'a token without SQL',
      `${TABLE_QUERY_HASH_PREFIX}${btoa(JSON.stringify({ limit: 1 }))}`,
    ],
  ])('names no query with %s', (_, hash) => {
    expect(decodeTableQueryHash(hash)).toBeUndefined()
  })

  it('treats parameters left at their defaults as the same query', () => {
    const { offset: _offset, ...withoutOffset } = getDefaultTableQuery(TABLE_ID)
    expect(
      isSameTableQuery(withoutOffset, getDefaultTableQuery(TABLE_ID)),
    ).toBe(true)
    expect(
      isSameTableQuery(FACETED_QUERY, getDefaultTableQuery(TABLE_ID)),
    ).toBe(false)
  })

  describe('getQueryTargetPath (SWC-4942)', () => {
    // The results' tableId names the table as the query's FROM does
    const shownTable = {
      entityId: TABLE_ID,
      entityType: EntityType.table,
      area: 'tables' as const,
    }

    it('is undefined for a query of the version shown', () => {
      expect(getQueryTargetPath(TABLE_ID, shownTable)).toBeUndefined()
      expect(
        getQueryTargetPath(TABLE_ID.toUpperCase(), shownTable),
      ).toBeUndefined()
      expect(
        getQueryTargetPath(`${TABLE_ID}.2`, {
          ...shownTable,
          versionNumber: 2,
        }),
      ).toBeUndefined()
      expect(getQueryTargetPath(undefined, shownTable)).toBeUndefined()
    })

    it('opens another version the query names, or the current version', () => {
      expect(getQueryTargetPath(`${TABLE_ID}.2`, shownTable)).toBe(
        `/Synapse:${TABLE_ID}.2/tables/`,
      )
      expect(
        getQueryTargetPath(TABLE_ID, { ...shownTable, versionNumber: 2 }),
      ).toBe(`/Synapse:${TABLE_ID}/tables/`)
    })

    it("stays on the current version when the query names the current version's number", () => {
      expect(
        getQueryTargetPath(`${TABLE_ID}.5`, {
          ...shownTable,
          currentVersionNumber: 5,
        }),
      ).toBeUndefined()
    })

    it('opens the entity the results are from', () => {
      expect(getQueryTargetPath(OTHER_ID, shownTable)).toBe(
        `/Synapse:${OTHER_ID}/tables/`,
      )
      expect(
        getQueryTargetPath(`${OTHER_ID}.2`, {
          ...shownTable,
          versionNumber: 2,
        }),
      ).toBe(`/Synapse:${OTHER_ID}.2/tables/`)
    })

    it('ignores the version of an entity whose versions are not shown', () => {
      const shownView = {
        ...shownTable,
        entityType: EntityType.materializedview,
      }
      expect(getQueryTargetPath(`${TABLE_ID}.2`, shownView)).toBeUndefined()
      expect(getQueryTargetPath(`${OTHER_ID}.2`, shownView)).toBe(
        `/Synapse:${OTHER_ID}/tables/`,
      )
    })

    describe('of a dataset', () => {
      const shownDataset = {
        entityId: TABLE_ID,
        entityType: EntityType.dataset,
        area: 'datasets' as const,
      }

      it('opens the draft of another dataset a query without a version names', () => {
        expect(getQueryTargetPath(OTHER_ID, shownDataset)).toBe(
          `/Synapse:${OTHER_ID}.draft/datasets/`,
        )
      })

      it('opens the draft that a query without a version queries from a stable version', () => {
        // The page opens a dataset's latest stable version for a path without `.draft`, so that path would run the
        // query again and navigate again
        expect(
          getQueryTargetPath(TABLE_ID, { ...shownDataset, versionNumber: 3 }),
        ).toBe(`/Synapse:${TABLE_ID}.draft/datasets/`)
        expect(
          getQueryTargetPath(OTHER_ID, { ...shownDataset, versionNumber: 3 }),
        ).toBe(`/Synapse:${OTHER_ID}.draft/datasets/`)
      })
    })
  })
})
