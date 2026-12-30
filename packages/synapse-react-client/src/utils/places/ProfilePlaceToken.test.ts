import {
  CURRENT_USER_PROFILE_ID,
  parseProfilePlaceToken,
  PROFILE_AREAS,
  PROJECT_FILTERS,
} from './ProfilePlaceToken'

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
