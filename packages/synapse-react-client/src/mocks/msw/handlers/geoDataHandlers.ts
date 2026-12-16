import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { GeoData, S3_GEODATA_ENDPOINT } from '@/synapse-client'
import { http, HttpHandler, HttpResponse } from 'msw'

export const MOCK_GOOGLE_MAPS_API_KEY = 'mockApiKey'

/** Every user's location: two places, one user each */
export const mockAllUsersGeoData: GeoData[] = [
  {
    location: 'Seattle, WA',
    latLng: [47.6062, -122.3321],
    userIds: [MOCK_USER_ID.toString()],
  },
  {
    location: 'Columbus, OH',
    latLng: [39.9612, -82.9988],
    userIds: [MOCK_USER_ID_2.toString()],
  },
]

/** The locations of the members of the team with `MOCK_TEAM_ID` */
export const mockTeamGeoData: GeoData[] = [mockAllUsersGeoData[0]]

/** The map's API key, every user's locations, and the locations of `MOCK_TEAM_ID`'s members */
export function getGeoDataHandlers(): HttpHandler[] {
  return [
    http.get(
      `${S3_GEODATA_ENDPOINT}googlemap.txt`,
      () =>
        new HttpResponse(MOCK_GOOGLE_MAPS_API_KEY, {
          headers: { 'Content-Type': 'text/plain' },
        }),
    ),
    http.get(`${S3_GEODATA_ENDPOINT}allPoints.json`, () =>
      HttpResponse.json(mockAllUsersGeoData),
    ),
    http.get(`${S3_GEODATA_ENDPOINT}${MOCK_TEAM_ID}.json`, () =>
      HttpResponse.json(mockTeamGeoData),
    ),
  ]
}
