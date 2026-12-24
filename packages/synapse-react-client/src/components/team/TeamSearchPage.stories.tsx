import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import TeamSearchPage from './TeamSearchPage'

const meta = {
  title: 'Synapse/Team/TeamSearchPage',
  component: TeamSearchPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
  },
  args: { place: { searchTerm: '', start: 0 } },
} satisfies Meta<typeof TeamSearchPage>
export default meta
type Story = StoryObj<typeof meta>

export const Results: Story = {
  args: { place: { searchTerm: 'Team', start: 0 } },
}

export const NoTeamsFound: Story = {
  args: { place: { searchTerm: 'no such team', start: 0 } },
  parameters: {
    msw: {
      handlers: {
        team: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/teams`, () =>
            HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
          ),
          ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
