import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  decodeSignedToken,
  getInvitationEmailEndpoints,
  getMembershipRequestEmailEndpoints,
  getSignedTokenEndpoint,
  getTeamEndpoint,
  getTeamMemberEmailEndpoints,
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

describe('email endpoints', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it('link to www.synapse.org when no stack is set on a site outside synapse.org, as SageAccountWeb and the portals do', () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
    expect(getTeamEndpoint()).toBe('https://www.synapse.org/Team:')
    expect(getSignedTokenEndpoint()).toBe(
      'https://www.synapse.org/SignedToken:',
    )
  })

  it("link to the portal's SignedToken and Team places", () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: 'https://repo-staging.prod.sagebase.org',
      PORTAL: 'https://staging.synapse.org/',
    }
    expect(getSignedTokenEndpoint()).toBe(
      'https://staging.synapse.org/SignedToken:',
    )
    expect(getTeamEndpoint()).toBe('https://staging.synapse.org/Team:')
    expect(getTeamMemberEmailEndpoints()).toEqual({
      teamEndpoint: 'https://staging.synapse.org/Team:',
      notificationUnsubscribeEndpoint:
        'https://staging.synapse.org/SignedToken:',
    })
    expect(getInvitationEmailEndpoints()).toEqual({
      acceptInvitationEndpoint: 'https://staging.synapse.org/SignedToken:',
      notificationUnsubscribeEndpoint:
        'https://staging.synapse.org/SignedToken:',
    })
    expect(getMembershipRequestEmailEndpoints()).toEqual({
      acceptRequestEndpoint: 'https://staging.synapse.org/SignedToken:',
      notificationUnsubscribeEndpoint:
        'https://staging.synapse.org/SignedToken:',
    })
  })

  it('are absolute when the portal is the current origin', () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: 'https://repo-prod.prod.sagebase.org',
      PORTAL: '/',
    }
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toBe('/')
    expect(getSignedTokenEndpoint()).toBe(
      `${window.location.origin}/SignedToken:`,
    )
    expect(getTeamEndpoint()).toBe(`${window.location.origin}/Team:`)
  })
})
