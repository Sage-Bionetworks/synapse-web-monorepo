import { findIgnoringCase, splitPlaceToken } from './PlaceUrl'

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
