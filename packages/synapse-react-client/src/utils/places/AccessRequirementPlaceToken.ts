import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import {
  findIgnoringCase,
  getPlacePath,
  isNumericId,
  parseDecodedPlaceTokenParameters,
  parseNumericIdParameter,
} from './PlaceUrl'

export const SUBJECT_ID_PARAMETER = 'ID'
export const SUBJECT_TYPE_PARAMETER = 'TYPE'
export const ACCESS_REQUIREMENT_ID_PARAMETER = 'AR_ID'
/** The parameter name SynapseWebClient uses; DiscussionPlaceToken has the same literal */
export const THREAD_ID_PARAMETER = 'threadId'

/** The subject types the access requirement pages support */
export type AccessRequirementSubjectType =
  | typeof RestrictableObjectType.ENTITY
  | typeof RestrictableObjectType.TEAM

const SUBJECT_TYPES: readonly AccessRequirementSubjectType[] = [
  RestrictableObjectType.ENTITY,
  RestrictableObjectType.TEAM,
]

/** Whether the access requirement pages support subjects of this type */
export function isAccessRequirementSubjectType(
  type: unknown,
): type is AccessRequirementSubjectType {
  return SUBJECT_TYPES.some(subjectType => subjectType === type)
}

const ENTITY_ID_REGEX = /^syn\d+$/i

/** The entity or team whose access requirements a page shows */
export type AccessRequirementSubject = {
  id: string
  type: AccessRequirementSubjectType
}

/** What an `AccessRequirement:` place token names */
export type AccessRequirementPlace = {
  /** Absent when the token has no AR_ID or a non-numeric one */
  accessRequirementId?: string
  /** The subject the user came from, when the token names a valid one */
  subject?: AccessRequirementSubject
  /** A discussion thread of a data access submission; reviewers are sent to the submission */
  threadId?: string
}

/** The subject ID as used in REST paths, or undefined when it is not a well-formed Synapse ID of the type */
function normalizeSubjectId(
  id: string,
  type: AccessRequirementSubjectType,
): string | undefined {
  if (type === RestrictableObjectType.TEAM) {
    return isNumericId(id) ? id : undefined
  }
  // Links to an entity's access requirements may name it by its bare number
  if (isNumericId(id)) {
    return `syn${id}`
  }
  return ENTITY_ID_REGEX.test(id) ? id : undefined
}

function parseSubject(
  parameters: Record<string, string>,
): AccessRequirementSubject | null {
  const type = findIgnoringCase(
    SUBJECT_TYPES,
    parameters[SUBJECT_TYPE_PARAMETER],
  )
  const id =
    type && parameters[SUBJECT_ID_PARAMETER]
      ? normalizeSubjectId(parameters[SUBJECT_ID_PARAMETER], type)
      : undefined
  return id && type ? { id, type } : null
}

/**
 * The subject of an `AccessRequirements:` token, `ID=<id>&TYPE=<ENTITY|TEAM>` in any order. TYPE ignores case, as in
 * SynapseWebClient; `null` when either is missing or invalid (an entity ID is `syn<digits>` or bare digits, which
 * become `syn<digits>`; a team ID digits).
 */
export function parseAccessRequirementsPlaceToken(
  token: string,
): AccessRequirementSubject | null {
  return parseSubject(parseDecodedPlaceTokenParameters(token))
}

/** `/AccessRequirements:ID=<id>&TYPE=<TYPE>`: the access requirements of an entity or team */
export function getAccessRequirementsPath(
  subject: AccessRequirementSubject,
): string {
  return getPlacePath(
    'AccessRequirements',
    `${SUBJECT_ID_PARAMETER}=${encodeURIComponent(subject.id)}&${SUBJECT_TYPE_PARAMETER}=${subject.type}`,
  )
}

/** Parses an `AccessRequirement:` token, `AR_ID=<id>[&ID=<id>&TYPE=<type>][&threadId=<id>]`; invalid values are dropped */
export function parseAccessRequirementPlaceToken(
  token: string,
): AccessRequirementPlace {
  const parameters = parseDecodedPlaceTokenParameters(token)
  const place: AccessRequirementPlace = {}
  const accessRequirementId = parseNumericIdParameter(
    parameters[ACCESS_REQUIREMENT_ID_PARAMETER],
  )
  if (accessRequirementId) {
    place.accessRequirementId = accessRequirementId
  }
  const subject = parseSubject(parameters)
  if (subject) {
    place.subject = subject
  }
  const threadId = parseNumericIdParameter(parameters[THREAD_ID_PARAMETER])
  if (threadId) {
    place.threadId = threadId
  }
  return place
}

/** `/AccessRequirement:AR_ID=<id>[&TYPE=<type>&ID=<id>]`: one access requirement, optionally for the subject the user came from */
export function getAccessRequirementPath(
  accessRequirementId: string | number,
  subject?: AccessRequirementSubject,
): string {
  const subjectParameters = subject
    ? `&${SUBJECT_TYPE_PARAMETER}=${subject.type}&${SUBJECT_ID_PARAMETER}=${encodeURIComponent(subject.id)}`
    : ''
  return getPlacePath(
    'AccessRequirement',
    `${ACCESS_REQUIREMENT_ID_PARAMETER}=${accessRequirementId}${subjectParameters}`,
  )
}
