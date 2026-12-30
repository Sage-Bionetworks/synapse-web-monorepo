import { STACK_MAP } from '@/utils/functions/getEndpoint'
import {
  buildParameterizedToken,
  decodePlaceTokenValue,
  findIgnoringCase,
  getPlacePath,
  getPortalPlaceUrl,
  isNumericId,
  parseDecodedPlaceTokenParameters,
  parseNumericIdParameter,
  parseParameterizedPlaceToken,
  parsePlaceUrl,
  PLACE_PREFIXES,
} from './PlaceUrl'

describe('findIgnoringCase', () => {
  it.each([
    ['team', 'TEAM'],
    ['Team', 'TEAM'],
    ['files', 'files'],
    ['FILES', 'files'],
  ])('finds %j as %j', (value, found) => {
    expect(findIgnoringCase(['TEAM', 'files'], value)).toBe(found)
  })

  it.each(['nope', '', undefined])('finds nothing for %j', value => {
    expect(findIgnoringCase(['TEAM', 'files'], value)).toBeUndefined()
  })
})

describe('decodePlaceTokenValue', () => {
  it('decodes URL encoding and keeps an invalid encoding as written', () => {
    expect(decodePlaceTokenValue('a%7Cb')).toBe('a|b')
    expect(decodePlaceTokenValue('%E0%A4%A')).toBe('%E0%A4%A')
  })

  it('decodes the values of parameters', () => {
    expect(parseDecodedPlaceTokenParameters('a=x%2Fy&b=%25')).toEqual({
      a: 'x/y',
      b: '%',
    })
  })
})

describe('isNumericId', () => {
  it.each(['1', '3436713'])('accepts %j', id => {
    expect(isNumericId(id)).toBe(true)
    expect(parseNumericIdParameter(id)).toBe(id)
  })

  it.each(['', '12a', '../1', '1?x', ' 1', 12, undefined, null])(
    'rejects %j',
    id => {
      expect(isNumericId(id)).toBe(false)
    },
  )

  it.each(['', '12a', undefined])('drops the parameter %j', id => {
    expect(parseNumericIdParameter(id)).toBeUndefined()
  })
})

describe('buildParameterizedToken', () => {
  it('encodes the set values in order', () => {
    expect(
      buildParameterizedToken([
        ['b', 'x/y'],
        ['a', undefined],
        ['c', ''],
        ['d', 5],
      ]),
    ).toBe('b=x%2Fy&d=5')
  })

  it('is default when no value is set', () => {
    expect(buildParameterizedToken([['a', undefined]])).toBe('default')
  })
})

describe('getPortalPlaceUrl', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it.each([
    ['production', 'https://www.synapse.org/AccessRequirement:AR_ID=5'],
    ['staging', 'https://staging.synapse.org/AccessRequirement:AR_ID=5'],
    ['development', 'https://dev.synapse.org/AccessRequirement:AR_ID=5'],
  ] as const)('links to the place on %s', (stack, url) => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP[stack]
    expect(getPortalPlaceUrl('/AccessRequirement:AR_ID=5')).toBe(url)
  })
})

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
