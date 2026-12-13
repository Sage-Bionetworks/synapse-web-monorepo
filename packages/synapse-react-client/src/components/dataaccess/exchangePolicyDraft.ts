import {
  getWholeNumberBoundsMessage,
  isWholeNumberWithin,
  WholeNumberBounds,
} from '@/utils/functions/wholeNumber'
import {
  OAuthClientTokenExchangePolicy,
  OAuthClientTokenExchangePolicyMaxScopesEnum,
} from '@sage-bionetworks/synapse-client'

/** The scopes an executor's OAuth client may be granted. The server rejects any other. */
export const TASK_EXECUTOR_SCOPE_OPTIONS = [
  OAuthClientTokenExchangePolicyMaxScopesEnum.view,
  OAuthClientTokenExchangePolicyMaxScopesEnum.download,
  OAuthClientTokenExchangePolicyMaxScopesEnum.modify,
]

export type LifetimeField =
  | 'subjectTokenLifetimeSeconds'
  | 'accessTokenLifetimeSeconds'
  | 'maxDelegationLifetimeSeconds'

/** Each lifetime's label and the bounds the server enforces, in seconds. */
export const EXCHANGE_POLICY_LIFETIMES: Record<
  LifetimeField,
  WholeNumberBounds & { label: string; description: string }
> = {
  subjectTokenLifetimeSeconds: {
    label: 'Subject Token Lifetime (seconds)',
    min: 1,
    max: 3600,
    description:
      'How long the single-use token Synapse sends with each invocation lives.',
  },
  accessTokenLifetimeSeconds: {
    label: 'Access Token Lifetime (seconds)',
    min: 60,
    max: 259200,
    description:
      'How long each access token from the exchange or a refresh lives.',
  },
  maxDelegationLifetimeSeconds: {
    label: 'Maximum Delegation Lifetime (seconds)',
    min: 60,
    description:
      'How long the client may keep refreshing, from the exchange. At least the access token lifetime.',
  },
}

export const LIFETIME_FIELDS = Object.keys(
  EXCHANGE_POLICY_LIFETIMES,
) as LifetimeField[]

/** The lifetimes a new policy starts with, in seconds. */
export const NEW_POLICY_LIFETIMES = {
  subjectTokenLifetimeSeconds: 300,
  accessTokenLifetimeSeconds: 3600,
  maxDelegationLifetimeSeconds: 86400,
} satisfies Record<LifetimeField, number>

/** A policy as its form holds it: each lifetime as entered. */
export type PolicyDraft = Record<LifetimeField, string> & {
  maxScopes: OAuthClientTokenExchangePolicyMaxScopesEnum[]
  allowRefresh: boolean
  allowExecutionConsent: boolean
}

/**
 * A new policy of the OAuth client `clientId`. It grants no scope until ACT picks some, and returns
 * no refresh token, but it allows data managers' consent, since Synapse invokes no executor of a
 * client whose policy doesn't.
 */
export function getNewPolicy(clientId: string): OAuthClientTokenExchangePolicy {
  return {
    clientId,
    maxScopes: [],
    ...NEW_POLICY_LIFETIMES,
    allowRefresh: false,
    allowExecutionConsent: true,
  }
}

export function toDraft(policy: OAuthClientTokenExchangePolicy): PolicyDraft {
  return {
    maxScopes: policy.maxScopes ?? [],
    subjectTokenLifetimeSeconds:
      policy.subjectTokenLifetimeSeconds?.toString() ?? '',
    accessTokenLifetimeSeconds:
      policy.accessTokenLifetimeSeconds?.toString() ?? '',
    maxDelegationLifetimeSeconds:
      policy.maxDelegationLifetimeSeconds?.toString() ?? '',
    allowRefresh: policy.allowRefresh ?? false,
    allowExecutionConsent: policy.allowExecutionConsent ?? false,
  }
}

/** `policy` as `draft` changes it, keeping its client and its etag, which a replace must send. */
export function toPolicy(
  draft: PolicyDraft,
  policy: OAuthClientTokenExchangePolicy,
): OAuthClientTokenExchangePolicy {
  return {
    ...policy,
    maxScopes: draft.maxScopes,
    subjectTokenLifetimeSeconds: Number(draft.subjectTokenLifetimeSeconds),
    accessTokenLifetimeSeconds: Number(draft.accessTokenLifetimeSeconds),
    maxDelegationLifetimeSeconds: Number(draft.maxDelegationLifetimeSeconds),
    allowRefresh: draft.allowRefresh,
    allowExecutionConsent: draft.allowExecutionConsent,
  }
}

function getLifetimeBounds(
  draft: PolicyDraft,
  field: LifetimeField,
): WholeNumberBounds {
  const { min, max } = EXCHANGE_POLICY_LIFETIMES[field]
  if (field !== 'maxDelegationLifetimeSeconds') {
    return { min, max }
  }
  // A delegation outlives each of its access tokens, so its floor rises to a valid access token lifetime.
  const { accessTokenLifetimeSeconds } = draft
  return isWholeNumberWithin(
    accessTokenLifetimeSeconds,
    EXCHANGE_POLICY_LIFETIMES.accessTokenLifetimeSeconds,
  )
    ? { min: Math.max(min, Number(accessTokenLifetimeSeconds)) }
    : { min }
}

/** Why a lifetime is invalid, or undefined when it is a whole number within its bounds. */
export function getLifetimeError(draft: PolicyDraft, field: LifetimeField) {
  const bounds = getLifetimeBounds(draft, field)
  return isWholeNumberWithin(draft[field], bounds)
    ? undefined
    : getWholeNumberBoundsMessage(bounds)
}

/** Whether `draft` grants a scope and every lifetime is valid, as the server requires. */
export function isPolicyDraftValid(draft: PolicyDraft) {
  return (
    draft.maxScopes.length > 0 &&
    LIFETIME_FIELDS.every(field => getLifetimeError(draft, field) == null)
  )
}
