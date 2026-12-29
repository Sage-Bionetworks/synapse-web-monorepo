import {
  getPeopleSearchPath,
  parsePeopleSearchPlaceToken,
} from './PeopleSearchPlaceToken'

describe('getPeopleSearchPath', () => {
  it.each([
    ['', 0, '/PeopleSearch:'],
    ['alice', 0, '/PeopleSearch:alice'],
    ['a b/c', 0, '/PeopleSearch:a%20b%2Fc'],
    ['alice', 24, '/PeopleSearch:alice/start/24'],
    ['', 48, '/PeopleSearch:/start/48'],
  ])('writes %j from %i as %s', (searchText, start, path) => {
    expect(getPeopleSearchPath(searchText, start)).toBe(path)
  })

  it('starts at the first result by default', () => {
    expect(getPeopleSearchPath('alice')).toBe('/PeopleSearch:alice')
  })
})

describe('parsePeopleSearchPlaceToken', () => {
  it.each([
    ['', { searchTerm: '', start: 0 }],
    ['alice', { searchTerm: 'alice', start: 0 }],
    ['a%20b%2Fc', { searchTerm: 'a b/c', start: 0 }],
    ['alice/start/24', { searchTerm: 'alice', start: 24 }],
    ['/start/48', { searchTerm: '', start: 48 }],
    // A start that isn't a number is ignored
    ['alice/start/abc', { searchTerm: 'alice', start: 0 }],
    ['alice/start/-5', { searchTerm: 'alice', start: 0 }],
    ['alice/start/1.5', { searchTerm: 'alice', start: 0 }],
    // An offset too large to be exact is ignored
    ['alice/start/99999999999999999999', { searchTerm: 'alice', start: 0 }],
    // With more than one delimiter, the whole token is the term, as in SynapseWebClient
    ['a/start/1/start/2', { searchTerm: 'a/start/1/start/2', start: 0 }],
    ['alice/start/', { searchTerm: 'alice/start/', start: 0 }],
    // A malformed escape is kept as typed
    ['100%', { searchTerm: '100%', start: 0 }],
  ])('parses %j', (token, place) => {
    expect(parsePeopleSearchPlaceToken(token)).toEqual(place)
  })

  it.each([
    ['a b/c', 0],
    ['alice', 24],
  ])(
    'reads back the place of the path it builds for %j from %i',
    (term, start) => {
      const token = getPeopleSearchPath(term, start).substring(
        '/PeopleSearch:'.length,
      )
      expect(parsePeopleSearchPlaceToken(token)).toEqual({
        searchTerm: term,
        start,
      })
    },
  )
})
