import { findIgnoringCase, getPlacePath, splitPlaceToken } from './PlaceUrl'

/** The tabs of a profile page that a `Profile:` place can name. `settings` is the account settings page on OneSage. */
export const PROFILE_AREAS = [
  'profile',
  'favorites',
  'projects',
  'challenges',
  'teams',
  'settings',
] as const

export type ProfileArea = (typeof PROFILE_AREAS)[number]

/** The project lists of a profile's Projects tab. */
export const PROJECT_FILTERS = [
  'all',
  'created_by_me',
  'favorites',
  'shared_directly_with_me',
  'all_my_team_projects',
  'team',
] as const

export type ProjectFilter = (typeof PROJECT_FILTERS)[number]

/** The user ID of a `Profile:` place that means the signed-in user. */
export const CURRENT_USER_PROFILE_ID = 'v'

/** The token SynapseWebClient's OAuth account linking returns to, after linking an external account to the signed-in user */
export const OAUTH_BOUND_TOKEN = 'oauth_bound'

/**
 * Whether the user ID of a `Profile:` place means the signed-in user: {@link CURRENT_USER_PROFILE_ID} in any case, or no
 * user ID at all
 */
export function isCurrentUserProfileId(userId: string): boolean {
  const lowerCaseUserId = userId.toLowerCase()
  return lowerCaseUserId === '' || lowerCaseUserId === CURRENT_USER_PROFILE_ID
}

/** Whether the user ID of a `Profile:` place is {@link OAUTH_BOUND_TOKEN}, in any case */
export function isOAuthBoundProfileId(userId: string): boolean {
  return userId.toLowerCase() === OAUTH_BOUND_TOKEN
}

/** The token of SynapseWebClient's profile editor, which became the account settings page. */
const EDIT_PROFILE_TOKEN = 'edit'

/** What a `Profile:` place token names. */
export type ProfilePlace = {
  /** A user ID, or {@link CURRENT_USER_PROFILE_ID} */
  userId: string
  area: ProfileArea
  projectFilter: ProjectFilter
  /** The team whose projects are listed, with the `team` project filter */
  teamId?: string
}

/**
 * Parses a `Profile:` place token the way SynapseWebClient does:
 * `<userId>[/<area>[/<project filter>[/<team ID>]]]`. An unknown area shows the profile, and an unknown project filter
 * shows all projects. The old profile editor's token, `edit`, names the signed-in user's settings.
 */
export function parseProfilePlaceToken(token: string): ProfilePlace {
  if (token.toLowerCase() === EDIT_PROFILE_TOKEN) {
    return {
      userId: CURRENT_USER_PROFILE_ID,
      area: 'settings',
      projectFilter: 'all',
    }
  }
  const [userId, areaSegment, filterSegment, teamId] = splitPlaceToken(
    token,
    '/',
  )
  const area = findIgnoringCase(PROFILE_AREAS, areaSegment) ?? 'profile'
  const projectFilter =
    (area === 'projects'
      ? findIgnoringCase(PROJECT_FILTERS, filterSegment)
      : undefined) ?? 'all'
  return {
    userId,
    area,
    projectFilter,
    teamId: projectFilter === 'team' ? teamId : undefined,
  }
}

/**
 * The path of a `Profile:` place, as SynapseWebClient writes it: `/Profile:<userId>/<area>`, then the project filter
 * for the `projects` area, then the team for the `team` filter. The area defaults to `profile` and the filter to `all`.
 */
export function getProfilePlacePath(
  place: Pick<ProfilePlace, 'userId'> & Partial<Omit<ProfilePlace, 'userId'>>,
): string {
  const { userId, area = 'profile', projectFilter = 'all', teamId } = place
  const segments = [userId, area]
  if (area === 'projects') {
    segments.push(projectFilter)
    if (projectFilter === 'team' && teamId) {
      segments.push(teamId)
    }
  }
  return getPlacePath('Profile', segments.join('/'))
}

/** The areas a profile page shows; `settings` is the account settings page on OneSage */
export type ShownProfileArea = Exclude<ProfileArea, 'settings'>

/** What a profile page knows about who is looking at a `Profile:` place */
export type ProfileViewer = {
  /** The signed-in user; none when signed out */
  currentUserId?: string
  /** The user the place's username names, once looked up */
  aliasUserId?: string
}

/** What a profile page does with a `Profile:` place */
export type ProfilePlaceResolution =
  /** The place means the signed-in user, but no one is signed in */
  | { kind: 'login' }
  /** The place names a user by username, which must be looked up */
  | { kind: 'lookupAlias'; alias: string }
  /** Tell the user their external account is linked, then replace the place with `path` */
  | { kind: 'oauthBound'; path: string }
  | { kind: 'redirect'; path: string }
  | { kind: 'show'; userId: string; isOwner: boolean; area: ShownProfileArea }

const NUMERIC_ID_REGEX = /^\d+$/

/**
 * Resolves a `Profile:` place as SynapseWebClient does. `v` (or no user ID) and a username are replaced by the user's ID,
 * keeping the area and filter. Only the owner sees areas other than the profile: anyone else is sent to the profile.
 */
export function resolveProfilePlace(
  place: ProfilePlace,
  { currentUserId, aliasUserId }: ProfileViewer,
): ProfilePlaceResolution {
  if (isOAuthBoundProfileId(place.userId)) {
    return currentUserId
      ? {
          kind: 'oauthBound',
          path: getProfilePlacePath({ userId: currentUserId }),
        }
      : { kind: 'login' }
  }
  let userId = place.userId
  if (isCurrentUserProfileId(place.userId)) {
    if (!currentUserId) {
      return { kind: 'login' }
    }
    userId = currentUserId
  } else if (!NUMERIC_ID_REGEX.test(place.userId)) {
    if (!aliasUserId) {
      return { kind: 'lookupAlias', alias: place.userId }
    }
    userId = aliasUserId
  }
  const isOwner = userId === currentUserId
  const area: ShownProfileArea =
    isOwner && place.area !== 'settings' ? place.area : 'profile'
  if (userId !== place.userId || area !== place.area) {
    return {
      kind: 'redirect',
      path: getProfilePlacePath({ ...place, userId, area }),
    }
  }
  return { kind: 'show', userId, isOwner, area }
}
