import { DEFAULT_SEARCH_QUERY, getProjectSearchPath } from './searchDefaults'
import { SearchQuery } from '@sage-bionetworks/synapse-types'

describe('getProjectSearchPath', () => {
  it('searches projects for the words separated by spaces or commas', () => {
    const [placePath, queryParam] = getProjectSearchPath(
      ' cancer,  data ,,genomics ',
    ).split('?query=')
    expect(placePath).toBe('/SearchV2:default')
    expect(JSON.parse(decodeURIComponent(queryParam)) as SearchQuery).toEqual({
      ...DEFAULT_SEARCH_QUERY,
      booleanQuery: [{ key: 'node_type', value: 'project', not: false }],
      queryTerm: ['cancer', 'data', 'genomics'],
    })
  })
})
