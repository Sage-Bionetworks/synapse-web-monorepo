import { getGeoDataHandlers } from '@/mocks/msw/handlers/geoDataHandlers'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import UserMapPage from './UserMapPage'

const meta = {
  title: 'Synapse/UserMapPage',
  component: UserMapPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: { geoData: getGeoDataHandlers() } },
    docs: {
      description: {
        component:
          'The Google Maps API key is restricted to certain domains, so the map itself may not load in Storybook.',
      },
    },
  },
} satisfies Meta<typeof UserMapPage>
export default meta
type Story = StoryObj<typeof meta>

export const AllUsers: Story = {}

export const Team: Story = {
  args: { teamId: String(MOCK_TEAM_ID) },
}

export const TeamNotFound: Story = {
  args: { teamId: String(MOCK_TEAM_ID) },
  parameters: {
    msw: {
      handlers: {
        team: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/team/:teamId`, () =>
            HttpResponse.json(
              { reason: `Team id: '${MOCK_TEAM_ID}' does not exist` },
              { status: 404 },
            ),
          ),
        ],
      },
    },
  },
}
