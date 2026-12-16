import {
  ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  AccessRequirement,
  JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  JsonSchemaAccessRequirement,
  LOCK_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  ManagedACTAccessRequirement,
  SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  SelfSignAccessRequirement,
  TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'

export const LOCK_ACCESS_REQUIREMENT_TEXT =
  'Access restricted pending review by Synapse Access and Compliance Team.'

export const getOldAccessRequirementInstructions = (ar: AccessRequirement) => {
  switch (ar.concreteType) {
    case MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
    case JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
    case SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      // uses wiki to store instructions
      return ''
    case TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      return ar.termsOfUse
    case ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      return ar.actContactInfo
    case LOCK_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      return LOCK_ACCESS_REQUIREMENT_TEXT
  }
}

/**
 * Returns true iff the access requirement can apply restrictions based on
 * accessor qualities, such as certification or validation status
 */
export const hasAccessorRequirement = (
  ar: AccessRequirement,
): ar is
  | SelfSignAccessRequirement
  | ManagedACTAccessRequirement
  | JsonSchemaAccessRequirement => {
  return (
    ar.concreteType === SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE ||
    ar.concreteType == MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE ||
    ar.concreteType == JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  )
}

/**
 * Returns true iff the access requirement implements HasTwoFactorAuthRequirement, so it can require
 * accessors to enable two-factor authentication
 */
export const hasTwoFactorAuthRequirement = (
  ar: AccessRequirement,
): ar is ManagedACTAccessRequirement | JsonSchemaAccessRequirement => {
  return (
    ar.concreteType === MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE ||
    ar.concreteType === JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  )
}

/**
 * Returns true iff the access requirement implements HasIdentityProviderRequirement, so it can restrict
 * which identity providers accessors must sign in with
 */
export const hasIdentityProviderRequirement = (
  ar: AccessRequirement,
): ar is ManagedACTAccessRequirement | JsonSchemaAccessRequirement => {
  return (
    ar.concreteType === MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE ||
    ar.concreteType === JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  )
}

/**
 * Returns true iff the access requirement implements HasDelegatedClientRequirement, so it can restrict
 * its data to downloads through the OAuth clients it delegates to
 */
export const hasDelegatedClientRequirement = (
  ar: AccessRequirement,
): ar is ManagedACTAccessRequirement | JsonSchemaAccessRequirement => {
  return (
    ar.concreteType === MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE ||
    ar.concreteType === JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  )
}

/**
 * The OAuth client IDs entered for an access requirement, each once. An entry can hold several IDs
 * separated by commas or whitespace, and anything that isn't a numeric client ID is dropped.
 */
export function normalizeDelegatedClientIds(entries: string[]) {
  return [
    ...new Set(
      entries
        .flatMap(entry => entry.split(/[\s,]+/))
        .filter(id => /^\d+$/.test(id)),
    ),
  ]
}
