import { QueryClient } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ALL_USERS_MAP_TITLE } from 'synapse-react-client/components/GoogleMap/UserMapPage'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { getGeoDataHandlers } from 'synapse-react-client/mocks/msw/handlers/geoDataHandlers'
import {
  MOCK_TEAM_ID,
  mockTeamData,
} from 'synapse-react-client/mocks/team/mockTeam'
import { server } from 'synapse-react-client/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import UserMapPlacePage, {
  getInvalidTeamIdMessage,
  MapPlace,
  parseMapPlaceToken,
} from './UserMapPage'

function renderPlace(token: string) {
  render(
    <FullContextProvider
      synapseContext={MOCK_CONTEXT_VALUE}
      queryClient={new QueryClient(defaultQueryClientConfig)}
      applicationSessionContext={MOCK_APPLICATION_SESSION_CONTEXT}
    >
      <MemoryRouter>
        <UserMapPlacePage token={token} />
      </MemoryRouter>
    </FullContextProvider>,
  )
}

describe('parseMapPlaceToken', () => {
  it.each<[string, MapPlace]>([
    ['', {}],
    ['all', {}],
    ['ALL', {}],
    ['3412', { teamId: '3412' }],
    ['..%2Fx', { invalidTeamId: '../x' }],
    ['../x', { invalidTeamId: '../x' }],
  ])('parses %j as %j', (token, expected) => {
    expect(parseMapPlaceToken(token)).toEqual(expected)
  })
})

describe('UserMapPlacePage', () => {
  it('shows the map of every user for the all token', async () => {
    server.use(...getGeoDataHandlers())
    renderPlace('all')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: ALL_USERS_MAP_TITLE,
      }),
    ).toBeVisible()
  })

  it("shows the map of a team's members for a team ID token", async () => {
    server.use(...getGeoDataHandlers())
    renderPlace(String(MOCK_TEAM_ID))
    expect(
      await screen.findByRole('link', { name: mockTeamData.name }),
    ).toHaveAttribute('href', getPlacePath('Team', String(MOCK_TEAM_ID)))
  })

  it('reports a token that is not a team ID without loading a team or the map', () => {
    // Loading a team or the map would first show a spinner
    renderPlace('..%2Fentity%2Fsyn123')
    expect(
      screen.getByText(getInvalidTeamIdMessage('../entity/syn123')),
    ).toBeVisible()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
