import {
  SubmissionState,
  VerificationStateEnum,
} from '@sage-bionetworks/synapse-client'
import { ACCESS_REQUIREMENT_ID_PARAMETER } from './AccessRequirementPlaceToken'
import {
  buildParameterizedToken,
  DEFAULT_PLACE_TOKEN,
  findIgnoringCase,
  getPlacePath,
  parseDecodedPlaceTokenParameters,
  parseNumericIdParameter,
} from './PlaceUrl'

export const VERIFICATION_STATE_PARAMETER = 'state'
export const SUBMITTER_ID_PARAMETER = 'submitterID'
export const ACCESSOR_USER_ID_PARAMETER = 'ACCESSOR_USER_ID'
export const SUBMISSION_STATE_PARAMETER = 'STATE'
export const SUBMITTER_USER_ID_PARAMETER = 'SUBMITTER_USER_ID'
export const EXPIRES_BEFORE_PARAMETER = 'EXPIRES_BEFORE'

/** The filters of the `ACT:` profile validation submissions list */
export type ProfileValidationFilters = {
  state?: VerificationStateEnum
  submitterId?: string
}

/** The filters of an `ACTDataAccessSubmissions:` list */
export type AccessRequirementSubmissionsFilters = {
  accessRequirementId?: string
  accessorId?: string
  state?: SubmissionState
}

/** The filters of the `ACTAccessApprovals:` accessor groups list */
export type AccessorGroupFilters = {
  accessRequirementId?: string
  submitterId?: string
  accessorId?: string
  /** Epoch milliseconds */
  expiresBefore?: number
}

export const ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH = getPlacePath(
  'ACTDataAccessSubmissionDashboard',
  DEFAULT_PLACE_TOKEN,
)

/** Drops the undefined values, so that parsed filters compare equal to the filters they were built from */
function definedOnly<T extends object>(filters: T): T {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined),
  ) as T
}

/** Parses an `ACT:` token, `state=<VerificationStateEnum>&submitterID=<id>`; the state ignores case, and invalid values are dropped */
export function parseActPlaceToken(token: string): ProfileValidationFilters {
  const parameters = parseDecodedPlaceTokenParameters(token)
  return definedOnly({
    state: findIgnoringCase(
      Object.values(VerificationStateEnum),
      parameters[VERIFICATION_STATE_PARAMETER],
    ),
    submitterId: parseNumericIdParameter(parameters[SUBMITTER_ID_PARAMETER]),
  })
}

/** The path of the `ACT:` profile validation submissions list with the given filters */
export function getActPath(filters: ProfileValidationFilters = {}): string {
  return getPlacePath(
    'ACT',
    buildParameterizedToken([
      [VERIFICATION_STATE_PARAMETER, filters.state],
      [SUBMITTER_ID_PARAMETER, filters.submitterId],
    ]),
  )
}

/** Parses an `ACTDataAccessSubmissions:` token, `AR_ID=<id>&ACCESSOR_USER_ID=<id>&STATE=<SubmissionState>`; invalid values are dropped */
export function parseActDataAccessSubmissionsPlaceToken(
  token: string,
): AccessRequirementSubmissionsFilters {
  const parameters = parseDecodedPlaceTokenParameters(token)
  return definedOnly({
    accessRequirementId: parseNumericIdParameter(
      parameters[ACCESS_REQUIREMENT_ID_PARAMETER],
    ),
    accessorId: parseNumericIdParameter(parameters[ACCESSOR_USER_ID_PARAMETER]),
    state: findIgnoringCase(
      Object.values(SubmissionState),
      parameters[SUBMISSION_STATE_PARAMETER],
    ),
  })
}

/** The path of the data access submissions of one access requirement, with the given filters */
export function getActDataAccessSubmissionsPath(
  filters: AccessRequirementSubmissionsFilters,
): string {
  return getPlacePath(
    'ACTDataAccessSubmissions',
    buildParameterizedToken([
      [ACCESS_REQUIREMENT_ID_PARAMETER, filters.accessRequirementId],
      [ACCESSOR_USER_ID_PARAMETER, filters.accessorId],
      [SUBMISSION_STATE_PARAMETER, filters.state],
    ]),
  )
}

/** Parses an `ACTAccessApprovals:` token, `AR_ID`, `SUBMITTER_USER_ID`, `ACCESSOR_USER_ID`, `EXPIRES_BEFORE` (epoch ms); invalid values are dropped */
export function parseActAccessApprovalsPlaceToken(
  token: string,
): AccessorGroupFilters {
  const parameters = parseDecodedPlaceTokenParameters(token)
  const expiresBefore = parseNumericIdParameter(
    parameters[EXPIRES_BEFORE_PARAMETER],
  )
  return definedOnly({
    accessRequirementId: parseNumericIdParameter(
      parameters[ACCESS_REQUIREMENT_ID_PARAMETER],
    ),
    submitterId: parseNumericIdParameter(
      parameters[SUBMITTER_USER_ID_PARAMETER],
    ),
    accessorId: parseNumericIdParameter(parameters[ACCESSOR_USER_ID_PARAMETER]),
    expiresBefore:
      expiresBefore === undefined ? undefined : Number(expiresBefore),
  })
}

/** The path of the accessor groups list with the given filters */
export function getActAccessApprovalsPath(
  filters: AccessorGroupFilters,
): string {
  return getPlacePath(
    'ACTAccessApprovals',
    buildParameterizedToken([
      [ACCESS_REQUIREMENT_ID_PARAMETER, filters.accessRequirementId],
      [SUBMITTER_USER_ID_PARAMETER, filters.submitterId],
      [ACCESSOR_USER_ID_PARAMETER, filters.accessorId],
      [EXPIRES_BEFORE_PARAMETER, filters.expiresBefore],
    ]),
  )
}
