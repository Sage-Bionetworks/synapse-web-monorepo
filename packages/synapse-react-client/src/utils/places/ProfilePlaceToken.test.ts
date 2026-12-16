import {
  CURRENT_USER_PROFILE_ID,
  getProfilePlacePath,
  isCurrentUserProfileId,
  isOAuthBoundProfileId,
  OAUTH_BOUND_TOKEN,
  parseProfilePlaceToken,
  PROFILE_AREAS,
  ProfilePlace,
  ProfilePlaceResolution,
  ProfileViewer,
  PROJECT_FILTERS,
  resolveProfilePlace,
} from './ProfilePlaceToken'

const PROFILE_PATH_PREFIX = '/Profile:'

function parseProfilePlacePath(path: string): ProfilePlace {
  expect(path.startsWith(PROFILE_PATH_PREFIX)).toBe(true)
  return parseProfilePlaceToken(path.slice(PROFILE_PATH_PREFIX.length))
}

describe('parseProfilePlaceToken', () => {
  it('shows the profile of a user ID alone', () => {
    expect(parseProfilePlaceToken('3345678')).toEqual({
      userId: '3345678',
      area: 'profile',
      projectFilter: 'all',
      teamId: undefined,
    })
  })

  it('reads the area and project filter case-insensitively', () => {
    expect(
      parseProfilePlaceToken(
        `${CURRENT_USER_PROFILE_ID}/Projects/Created_By_Me`,
      ),
    ).toEqual({
      userId: CURRENT_USER_PROFILE_ID,
      area: 'projects',
      projectFilter: 'created_by_me',
      teamId: undefined,
    })
    expect(parseProfilePlaceToken('v/settings').area).toBe('settings')
  })

  it.each(PROFILE_AREAS)('reads the %s area', area => {
    expect(parseProfilePlaceToken(`v/${area.toUpperCase()}`).area).toBe(area)
  })

  it.each(PROJECT_FILTERS)('reads the %s project filter', projectFilter => {
    expect(
      parseProfilePlaceToken(`v/projects/${projectFilter.toUpperCase()}`)
        .projectFilter,
    ).toBe(projectFilter)
  })

  it("opens the signed-in user's settings for the old profile editor's token", () => {
    expect(parseProfilePlaceToken('Edit')).toMatchObject({
      userId: CURRENT_USER_PROFILE_ID,
      area: 'settings',
    })
  })

  it('reads the team whose projects are listed', () => {
    expect(parseProfilePlaceToken('v/projects/team/3456')).toMatchObject({
      projectFilter: 'team',
      teamId: '3456',
    })
    expect(parseProfilePlaceToken('v/projects/all/3456').teamId).toBeUndefined()
    expect(parseProfilePlaceToken('v/projects/team/').teamId).toBeUndefined()
  })

  it('falls back to the profile and all projects', () => {
    expect(parseProfilePlaceToken('v/unknown')).toMatchObject({
      area: 'profile',
      projectFilter: 'all',
    })
    expect(parseProfilePlaceToken('v/projects/unknown').projectFilter).toBe(
      'all',
    )
    expect(parseProfilePlaceToken('v/teams/team').projectFilter).toBe('all')
  })
})

describe('isCurrentUserProfileId', () => {
  it.each([CURRENT_USER_PROFILE_ID, 'V', ''])(
    'means the signed-in user: "%s"',
    id => {
      expect(isCurrentUserProfileId(id)).toBe(true)
    },
  )

  it.each(['3345678', 'jdoe', 'vv'])('names another user: %s', id => {
    expect(isCurrentUserProfileId(id)).toBe(false)
  })
})

describe('isOAuthBoundProfileId', () => {
  it.each([OAUTH_BOUND_TOKEN, 'OAuth_Bound'])('is the OAuth token: %s', id => {
    expect(isOAuthBoundProfileId(id)).toBe(true)
  })

  it.each(['oauth', 'v', '3345678'])('is not the OAuth token: %s', id => {
    expect(isOAuthBoundProfileId(id)).toBe(false)
  })
})

describe('getProfilePlacePath', () => {
  it('writes the area always, as SynapseWebClient does', () => {
    expect(getProfilePlacePath({ userId: '3345678' })).toBe(
      '/Profile:3345678/profile',
    )
    expect(getProfilePlacePath({ userId: 'v', area: 'teams' })).toBe(
      '/Profile:v/teams',
    )
  })

  it('writes the project filter only for the projects area, and the team only for the team filter', () => {
    expect(getProfilePlacePath({ userId: 'v', area: 'projects' })).toBe(
      '/Profile:v/projects/all',
    )
    expect(
      getProfilePlacePath({
        userId: 'v',
        area: 'projects',
        projectFilter: 'team',
        teamId: '3456',
      }),
    ).toBe('/Profile:v/projects/team/3456')
    expect(
      getProfilePlacePath({
        userId: 'v',
        area: 'projects',
        projectFilter: 'all',
        teamId: '3456',
      }),
    ).toBe('/Profile:v/projects/all')
    expect(
      getProfilePlacePath({
        userId: 'v',
        area: 'challenges',
        projectFilter: 'favorites',
      }),
    ).toBe('/Profile:v/challenges')
  })

  it.each(PROFILE_AREAS)('round-trips the %s area', area => {
    const place: ProfilePlace = {
      userId: '3345678',
      area,
      projectFilter: 'all',
      teamId: undefined,
    }
    expect(parseProfilePlacePath(getProfilePlacePath(place))).toEqual(place)
  })

  it.each(PROJECT_FILTERS)(
    'round-trips the %s project filter',
    projectFilter => {
      const place: ProfilePlace = {
        userId: CURRENT_USER_PROFILE_ID,
        area: 'projects',
        projectFilter,
        teamId: projectFilter === 'team' ? '3456' : undefined,
      }
      expect(parseProfilePlacePath(getProfilePlacePath(place))).toEqual(place)
    },
  )
})

describe('resolveProfilePlace', () => {
  const ME = '111'
  const OTHER = '222'
  const signedIn: ProfileViewer = { currentUserId: ME }
  const signedOut: ProfileViewer = {}

  it.each<[string, string, ProfileViewer, ProfilePlaceResolution]>([
    [
      'asks a signed-out user to log in for their own profile',
      'v/projects',
      signedOut,
      { kind: 'login' },
    ],
    [
      'asks a signed-out user to log in for an OAuth link',
      OAUTH_BOUND_TOKEN,
      signedOut,
      { kind: 'login' },
    ],
    [
      "replaces 'v', in any case, with the signed-in user's ID, keeping the area, filter and team",
      'V/projects/team/5',
      signedIn,
      { kind: 'redirect', path: `/Profile:${ME}/projects/team/5` },
    ],
    [
      "replaces no user ID with the signed-in user's profile",
      '',
      signedIn,
      { kind: 'redirect', path: `/Profile:${ME}/profile` },
    ],
    [
      'looks up a username',
      'jdoe/projects',
      signedIn,
      { kind: 'lookupAlias', alias: 'jdoe' },
    ],
    [
      "replaces a looked-up username with the owner's ID, keeping the area",
      'jdoe/teams',
      { currentUserId: ME, aliasUserId: ME },
      { kind: 'redirect', path: `/Profile:${ME}/teams` },
    ],
    [
      "replaces another user's looked-up username with their ID and profile",
      'jdoe/teams',
      { currentUserId: ME, aliasUserId: OTHER },
      { kind: 'redirect', path: `/Profile:${OTHER}/profile` },
    ],
    [
      "sends another user from someone's teams to their profile",
      `${OTHER}/teams`,
      signedIn,
      { kind: 'redirect', path: `/Profile:${OTHER}/profile` },
    ],
    [
      "sends a signed-out user from someone's projects to their profile",
      `${OTHER}/projects/created_by_me`,
      signedOut,
      { kind: 'redirect', path: `/Profile:${OTHER}/profile` },
    ],
    [
      "shows the owner's settings place as their profile",
      `${ME}/settings`,
      signedIn,
      { kind: 'redirect', path: `/Profile:${ME}/profile` },
    ],
    [
      'tells the user their external account is linked, then shows their profile',
      OAUTH_BOUND_TOKEN,
      signedIn,
      { kind: 'oauthBound', path: `/Profile:${ME}/profile` },
    ],
    [
      "shows someone's profile to another user",
      `${OTHER}/profile`,
      signedIn,
      { kind: 'show', userId: OTHER, isOwner: false, area: 'profile' },
    ],
    [
      "shows someone's profile to a signed-out user",
      `${OTHER}`,
      signedOut,
      { kind: 'show', userId: OTHER, isOwner: false, area: 'profile' },
    ],
    [
      'shows the owner any of their areas',
      `${ME}/challenges`,
      signedIn,
      { kind: 'show', userId: ME, isOwner: true, area: 'challenges' },
    ],
  ])('%s', (_, token, viewer, resolution) => {
    expect(resolveProfilePlace(parseProfilePlaceToken(token), viewer)).toEqual(
      resolution,
    )
  })
})
