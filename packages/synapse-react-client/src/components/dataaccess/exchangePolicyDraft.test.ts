import { createMockOAuthClientTokenExchangePolicy } from '@/mocks/curation/mockCurationTask'
import { OAuthScope } from '@sage-bionetworks/synapse-client'
import {
  getLifetimeError,
  getNewPolicy,
  isPolicyDraftValid,
  LifetimeField,
  NEW_POLICY_LIFETIMES,
  PolicyDraft,
  toDraft,
  toPolicy,
} from './exchangePolicyDraft'

const VALID: PolicyDraft = {
  maxScopes: [OAuthScope.view],
  subjectTokenLifetimeSeconds: '300',
  accessTokenLifetimeSeconds: '3600',
  maxDelegationLifetimeSeconds: '86400',
  allowRefresh: true,
  allowExecutionConsent: true,
}

describe('getLifetimeError', () => {
  it.each<[LifetimeField, Partial<PolicyDraft>, string | undefined]>([
    [
      'subjectTokenLifetimeSeconds',
      { subjectTokenLifetimeSeconds: '0' },
      'Must be a whole number from 1 to 3600',
    ],
    [
      'subjectTokenLifetimeSeconds',
      { subjectTokenLifetimeSeconds: '1' },
      undefined,
    ],
    [
      'subjectTokenLifetimeSeconds',
      { subjectTokenLifetimeSeconds: '3600' },
      undefined,
    ],
    [
      'subjectTokenLifetimeSeconds',
      { subjectTokenLifetimeSeconds: '3601' },
      'Must be a whole number from 1 to 3600',
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '59' },
      'Must be a whole number from 60 to 259200',
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '60' },
      undefined,
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '259200' },
      undefined,
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '259201' },
      'Must be a whole number from 60 to 259200',
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '' },
      'Must be a whole number from 60 to 259200',
    ],
    [
      'accessTokenLifetimeSeconds',
      { accessTokenLifetimeSeconds: '90.5' },
      'Must be a whole number from 60 to 259200',
    ],
    [
      'maxDelegationLifetimeSeconds',
      { maxDelegationLifetimeSeconds: '3600' },
      undefined,
    ],
    [
      'maxDelegationLifetimeSeconds',
      { maxDelegationLifetimeSeconds: '3599' },
      'Must be a whole number of at least 3600',
    ],
    [
      'maxDelegationLifetimeSeconds',
      { maxDelegationLifetimeSeconds: '9007199254740993' },
      'Must be a whole number of at least 3600',
    ],
    // An invalid access token lifetime leaves the delegation's own floor
    [
      'maxDelegationLifetimeSeconds',
      { accessTokenLifetimeSeconds: 'x', maxDelegationLifetimeSeconds: '60' },
      undefined,
    ],
    [
      'maxDelegationLifetimeSeconds',
      { accessTokenLifetimeSeconds: 'x', maxDelegationLifetimeSeconds: '59' },
      'Must be a whole number of at least 60',
    ],
  ])('%s of %j -> %s', (field, change, error) => {
    // call under test
    expect(getLifetimeError({ ...VALID, ...change }, field)).toBe(error)
  })
})

describe('isPolicyDraftValid', () => {
  it.each<[string, Partial<PolicyDraft>, boolean]>([
    ['a policy with a scope and valid lifetimes', {}, true],
    ['a policy with no scope', { maxScopes: [] }, false],
    [
      'a policy with an invalid lifetime',
      { subjectTokenLifetimeSeconds: '0' },
      false,
    ],
  ])('%s -> %s', (_, change, expected) => {
    // call under test
    expect(isPolicyDraftValid({ ...VALID, ...change })).toBe(expected)
  })
})

describe('getNewPolicy', () => {
  it('grants nothing and returns no refresh token, but allows execution consent', () => {
    // call under test
    expect(getNewPolicy('1001')).toEqual({
      clientId: '1001',
      maxScopes: [],
      ...NEW_POLICY_LIFETIMES,
      allowRefresh: false,
      allowExecutionConsent: true,
    })
  })
})

describe('toDraft and toPolicy', () => {
  it('round-trips a policy, keeping its client and etag', () => {
    const policy = createMockOAuthClientTokenExchangePolicy()

    // call under test
    expect(toPolicy(toDraft(policy), policy)).toEqual(policy)
  })

  it('applies the draft to the policy', () => {
    const policy = createMockOAuthClientTokenExchangePolicy()

    // call under test
    expect(toPolicy(VALID, policy)).toEqual({
      ...policy,
      maxScopes: [OAuthScope.view],
      subjectTokenLifetimeSeconds: 300,
      accessTokenLifetimeSeconds: 3600,
      maxDelegationLifetimeSeconds: 86400,
      allowRefresh: true,
      allowExecutionConsent: true,
    })
  })
})
