import {
  getPlacePath,
  parseParameterizedPlaceToken,
  parsePlaceUrl,
  PLACE_PREFIXES,
} from './PlaceUrl'

describe('parsePlaceUrl', () => {
  it.each(PLACE_PREFIXES)('recognizes the %s place', prefix => {
    expect(parsePlaceUrl(getPlacePath(prefix, 'token/sub'))).toEqual({
      prefix,
      token: 'token/sub',
    })
  })

  it('takes the whole path after the first colon as the token, still encoded', () => {
    expect(parsePlaceUrl('/Synapse:syn123/wiki/456')).toEqual({
      prefix: 'Synapse',
      token: 'syn123/wiki/456',
    })
    expect(parsePlaceUrl('/Search:cancer%20data:2')).toEqual({
      prefix: 'Search',
      token: 'cancer%20data:2',
    })
    expect(parsePlaceUrl('/Trash:')).toEqual({ prefix: 'Trash', token: '' })
  })

  it('matches prefixes exactly, as SynapseWebClient does', () => {
    expect(parsePlaceUrl('/synapse:syn123')).toBeNull()
    expect(parsePlaceUrl('/Synapsee:syn123')).toBeNull()
    expect(parsePlaceUrl('/files/Synapse:syn123')).toBeNull()
  })

  it('names no place for paths without a prefix', () => {
    expect(parsePlaceUrl('/')).toBeNull()
    expect(parsePlaceUrl('/Portal.html')).toBeNull()
    expect(parsePlaceUrl('/Home')).toBeNull()
  })
})

describe('parseParameterizedPlaceToken', () => {
  it('reads key=value pairs', () => {
    expect(
      parseParameterizedPlaceToken('AR_ID=123&STATE=SUBMITTED&threadId=4'),
    ).toEqual({ AR_ID: '123', STATE: 'SUBMITTED', threadId: '4' })
  })

  it('has no parameters for the default token', () => {
    expect(parseParameterizedPlaceToken('default')).toEqual({})
    expect(parseParameterizedPlaceToken('')).toEqual({})
  })

  it('ignores pairs that are not a key and a value, as Java split read them', () => {
    expect(parseParameterizedPlaceToken('a=1&b&c=2=3&d=&e=5=')).toEqual({
      a: '1',
      e: '5',
    })
  })
})
