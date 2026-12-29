import {
  getGeoDataHandlers,
  mockAllUsersGeoData,
  mockTeamGeoData,
} from '@/mocks/msw/handlers/geoDataHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  getEndpoint,
  BackendDestinationEnum,
} from '@/utils/functions/getEndpoint'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { initialize } from '@googlemaps/jest-mocks'
import { GoogleMap as ReactGoogleMap, LoadScript } from '@react-google-maps/api'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ComponentProps } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import UserMapPage, {
  ALL_USERS_MAP_TITLE,
  UserMapPageProps,
} from './UserMapPage'

vi.mock('@react-google-maps/api', () => ({
  LoadScript: ({ children }: ComponentProps<typeof LoadScript>) => (
    <div data-testid="LoadScript">{children}</div>
  ),
  GoogleMap: ({ children }: ComponentProps<typeof ReactGoogleMap>) => (
    <div data-testid="GoogleMap">{children}</div>
  ),
  Marker: () => <div data-testid="Marker" />,
  InfoWindow: () => null,
}))

function renderPage(props: UserMapPageProps) {
  const router = createMemoryRouter(
    [{ path: '*', element: <UserMapPage {...props} /> }],
    { initialEntries: ['/Map:all'] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
}

describe('UserMapPage', () => {
  beforeEach(() => {
    server.use(...getGeoDataHandlers())
    initialize()
  })

  it('titles the map of every user and shows every location', async () => {
    renderPage({})
    expect(
      screen.getByRole('heading', { level: 1, name: ALL_USERS_MAP_TITLE }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe(ALL_USERS_MAP_TITLE))
    expect(await screen.findAllByTestId('Marker')).toHaveLength(
      mockAllUsersGeoData.length,
    )
  })

  it("titles a team's map with the team name, linking to the team, and shows the team's locations", async () => {
    expect(mockTeamGeoData).not.toHaveLength(mockAllUsersGeoData.length)
    renderPage({ teamId: String(MOCK_TEAM_ID) })
    const link = await screen.findByRole('link', { name: mockTeamData.name })
    expect(link).toHaveAttribute(
      'href',
      getPlacePath('Team', String(MOCK_TEAM_ID)),
    )
    expect(screen.queryByText(ALL_USERS_MAP_TITLE)).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe(mockTeamData.name))
    await waitFor(() =>
      expect(screen.getAllByTestId('Marker')).toHaveLength(
        mockTeamGeoData.length,
      ),
    )
  })

  it('reports a team that cannot be loaded', async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/team/:teamId`,
        () => HttpResponse.json({ reason: 'Team not found' }, { status: 404 }),
      ),
    )
    renderPage({ teamId: String(MOCK_TEAM_ID) })
    expect(await screen.findByText('Team not found')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
