import { getTeamSearchPath } from './TeamSearchPlaceToken'

describe('getTeamSearchPath', () => {
  it.each([
    ['', '/TeamSearch:'],
    ['alpha', '/TeamSearch:alpha'],
    ['a b/c', '/TeamSearch:a%20b%2Fc'],
  ])('writes %j as %s', (searchText, path) => {
    expect(getTeamSearchPath(searchText)).toBe(path)
  })
})
