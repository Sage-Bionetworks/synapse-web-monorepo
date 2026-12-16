import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import {
  decodeSignedToken,
  isNumericId,
  parseSignedTokenPlaceToken,
} from './SignedTokenPlaceToken'

describe('parseSignedTokenPlaceToken', () => {
  it.each([
    ['abc123', 'abc123'],
    ['JoinTeamSignedToken/abc123', 'abc123'],
    ['', ''],
  ])('reads the signed token of %j', (token, signedToken) => {
    expect(parseSignedTokenPlaceToken(token)).toBe(signedToken)
  })

  it.each(['a/b/c', 'type/', '/'])(
    'has no signed token for %j, as SynapseWebClient',
    token => {
      expect(parseSignedTokenPlaceToken(token)).toBeUndefined()
    },
  )
})

describe('decodeSignedToken', () => {
  it('decodes a hex-encoded JSON token', () => {
    const token = {
      concreteType: 'org.sagebionetworks.repo.model.JoinTeamSignedToken',
      teamId: '123',
      memberId: '456',
      hmac: 'abc',
    }
    expect(decodeSignedToken(encodeSignedToken(token))).toEqual(token)
  })

  it('decodes UTF-8 text', () => {
    const token = { concreteType: 'x', message: 'café ✓' }
    expect(decodeSignedToken(encodeSignedToken(token).toUpperCase())).toEqual(
      token,
    )
  })

  it.each([
    ['empty', ''],
    ['odd-length', 'abc'],
    ['non-hex', 'zz'],
    ['not JSON', '6e6f74206a736f6e'],
    ['null', encodeSignedToken(null)],
    ['a number', encodeSignedToken(42)],
    ['a string', encodeSignedToken('token')],
    ['an array', encodeSignedToken([{ concreteType: 'x' }])],
  ])('throws for %s input, which is not a serialized token', (_, hex) => {
    expect(() => decodeSignedToken(hex)).toThrow()
  })
})

describe('isNumericId', () => {
  it.each(['1', '3436713'])('accepts %j', id => {
    expect(isNumericId(id)).toBe(true)
  })

  it.each(['', '12a', '../1', '1?x', ' 1', 12, undefined, null])(
    'rejects %j',
    id => {
      expect(isNumericId(id)).toBe(false)
    },
  )
})
