import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'

/**
 * The prefixes of SynapseWebClient's places, in a URL's first path segment before the first `:` (`/Synapse:syn123`,
 * `/Profile:v/projects`). Kept in step with the tokenizers GWT's `AppPlaceHistoryMapper` registers.
 */
export const PLACE_PREFIXES = [
  'Home',
  'LoginPlace',
  'PasswordReset',
  'RegisterAccount',
  'Profile',
  'ComingSoon',
  'Synapse',
  'Wiki',
  'Challenges',
  'Help',
  'Governance',
  'Team',
  'Map',
  'TeamSearch',
  'PeopleSearch',
  'Quiz',
  'Account',
  'ChangeUsername',
  'Trash',
  'StandaloneWiki',
  'SignedToken',
  'Error',
  'ACT',
  'SynapseForum',
  'Subscription',
  'AccessRequirements',
  'AccessRequirement',
  'ACTDataAccessSubmissions',
  'ACTDataAccessSubmissionDashboard',
  'ACTAccessApprovals',
  'EmailInvitation',
  'PasswordResetSignedToken',
  'DataAccessApprovalToken',
  'PersonalAccessTokens',
  'DownloadCart',
  'DataAccessManagement',
  'RequestHistory',
  'OAuthClientEditor',
  'TwoFactorAuth',
  'Following',
  'TrustCenter',
  'Chat',
  'Plans',
  'DataCatalog',
  'Grid',
  'SearchV2',
  'Search',
  'CuratorDashboard',
] as const

export type PlacePrefix = (typeof PLACE_PREFIXES)[number]

/** A SynapseWebClient place: its prefix and its token, still URL-encoded as it appears in the path. */
export type PlaceUrl = {
  prefix: PlacePrefix
  token: string
}

const PLACE_PREFIX_SET: ReadonlySet<string> = new Set(PLACE_PREFIXES)

function isPlacePrefix(prefix: string): prefix is PlacePrefix {
  return PLACE_PREFIX_SET.has(prefix)
}

/**
 * The place a URL path names, or `null` if it names none. As in SynapseWebClient, the token is the whole path after
 * `/<Prefix>:`, and the prefix must match exactly, including case. The query string and hash are not part of a token.
 */
export function parsePlaceUrl(pathname: string): PlaceUrl | null {
  const placePath = pathname.replace(/^\//, '')
  const colon = placePath.indexOf(':')
  if (colon < 0) {
    return null
  }
  const prefix = placePath.slice(0, colon)
  if (!isPlacePrefix(prefix)) {
    return null
  }
  return { prefix, token: placePath.slice(colon + 1) }
}

/** The path of a place: `/<prefix>:<token>`. The token is used as given, so encode it first where needed. */
export function getPlacePath(prefix: PlacePrefix, token: string): string {
  return `/${prefix}:${token}`
}

/**
 * Splits a place token the way SynapseWebClient's Java tokenizers did: `String.split` drops empty parts at the end, so
 * `syn123/files/` has two segments and `email=` has no value.
 */
export function splitPlaceToken(token: string, separator: string): string[] {
  const parts = token.split(separator)
  while (parts.length > 1 && parts.at(-1) === '') {
    parts.pop()
  }
  return parts
}

/** The value in `values` that equals `value` ignoring case, if any. */
export function findIgnoringCase<T extends string>(
  values: readonly T[],
  value: string | undefined,
): T | undefined {
  const lowerCaseValue = value?.toLowerCase()
  return values.find(candidate => candidate.toLowerCase() === lowerCaseValue)
}

/** The token of a place shown with no parameters */
export const DEFAULT_PLACE_TOKEN = 'default'

/** The place SynapseWebClient opens when there is nowhere else to go */
export const DEFAULT_PLACE_PATH = getPlacePath('Home', '0')

const NUMERIC_ID_REGEX = /^\d+$/

/**
 * The parameters of a parameterized place token (`key1=value1&key2=value2`). The token `default` has none, and a
 * pair that isn't a key and a non-empty value is ignored. Values are returned as they appear in the token.
 */
export function parseParameterizedPlaceToken(
  token: string,
): Record<string, string> {
  const parameters: Record<string, string> = {}
  for (const pair of token.split('&')) {
    const keyAndValue = splitPlaceToken(pair, '=')
    if (keyAndValue.length === 2) {
      parameters[keyAndValue[0]] = keyAndValue[1]
    }
  }
  return parameters
}

/** Decodes a token value, keeping it as written when it is not valid URL encoding */
export function decodePlaceTokenValue(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** The decoded parameters of a parameterized place token */
export function parseDecodedPlaceTokenParameters(
  token: string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(parseParameterizedPlaceToken(token)).map(([key, value]) => [
      key,
      decodePlaceTokenValue(value),
    ]),
  )
}

/** Whether the value is a Synapse numeric ID (digits only) */
export function isNumericId(value: unknown): value is string {
  return typeof value === 'string' && NUMERIC_ID_REGEX.test(value)
}

/** The value as a Synapse numeric ID, or undefined when it is missing or not digits only */
export function parseNumericIdParameter(
  value: string | undefined,
): string | undefined {
  return isNumericId(value) ? value : undefined
}

/** A parameterized token from pairs in the given order, values URL-encoded; `default` when no value is set */
export function buildParameterizedToken(
  pairs: [string, string | number | undefined][],
): string {
  const token = pairs
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&')
  return token || DEFAULT_PLACE_TOKEN
}

/**
 * A place path as a URL on the current stack's portal, for links that open SynapseWebClient from outside it (such as
 * from a portal). The same as the path on synapse.org.
 */
export function getPortalPlaceUrl(placePath: string): string {
  return `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}${placePath.replace(/^\//, '')}`
}
