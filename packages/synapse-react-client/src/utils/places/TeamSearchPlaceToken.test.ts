import {
  getTeamSearchPath,
  getTeamSearchRedirectPath,
  parseTeamSearchPlaceToken,
} from './TeamSearchPlaceToken'

describe('getTeamSearchPath', () => {
  it.each([
    ['', '/TeamSearch:'],
    ['alpha', '/TeamSearch:alpha'],
    ['a b/c', '/TeamSearch:a%20b%2Fc'],
  ])('writes %j as %s', (searchText, path) => {
    expect(getTeamSearchPath(searchText)).toBe(path)
  })
})

describe('parseTeamSearchPlaceToken', () => {
  it.each([
    ['', { searchTerm: '', start: 0 }],
    ['alpha', { searchTerm: 'alpha', start: 0 }],
    ['a%20b%2Fc', { searchTerm: 'a b/c', start: 0 }],
    ['alpha/start/30', { searchTerm: 'alpha', start: 30 }],
    ['a%20b/start/60', { searchTerm: 'a b', start: 60 }],
    ['/start/30', { searchTerm: '', start: 30 }],
    // A start that isn't a number is ignored
    ['alpha/start/abc', { searchTerm: 'alpha', start: 0 }],
    ['alpha/start/-5', { searchTerm: 'alpha', start: 0 }],
    // An offset too large to be exact is ignored
    ['alpha/start/99999999999999999999', { searchTerm: 'alpha', start: 0 }],
    // With more than one delimiter, the whole token is the term, as in SynapseWebClient
    ['a/start/1/start/2', { searchTerm: 'a/start/1/start/2', start: 0 }],
    ['alpha/start/', { searchTerm: 'alpha/start/', start: 0 }],
    // A malformed escape is kept as typed
    ['100%', { searchTerm: '100%', start: 0 }],
  ])('parses %j', (token, place) => {
    expect(parseTeamSearchPlaceToken(token)).toEqual(place)
  })

  it('reads back the term of the path it builds', () => {
    const term = 'a b/start/c'
    const token = getTeamSearchPath(term).substring('/TeamSearch:'.length)
    expect(parseTeamSearchPlaceToken(token)).toEqual({
      searchTerm: term,
      start: 0,
    })
  })
})

describe('getTeamSearchRedirectPath', () => {
  it.each([
    ['syn123', '/Synapse:syn123'],
    [' SYN123 ', '/Synapse:syn123'],
    ['syn123.4', '/Synapse:syn123.4'],
    ['@Alice', '/PeopleSearch:alice'],
    ['@a b', '/PeopleSearch:a%20b'],
  ])('sends %j to %s', (term, path) => {
    expect(getTeamSearchRedirectPath(term)).toBe(path)
  })

  it.each(['', '  ', 'alpha', 'syn', 'my syn123 team', 'a@b'])(
    'searches teams for %j',
    term => {
      expect(getTeamSearchRedirectPath(term)).toBeNull()
    },
  )
})
