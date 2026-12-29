import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import EditTeamDialog from './EditTeamDialog'

const meta = {
  title: 'Synapse/Team/EditTeamDialog',
  component: EditTeamDialog,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
  },
  args: {
    team: mockTeamData,
    open: true,
    onClose: fn(),
  },
} satisfies Meta<typeof EditTeamDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const SaveFails: Story = {
  parameters: {
    msw: {
      handlers: {
        // MSW uses the first matching handler, so the failure goes before the team defaults
        team: [
          http.put(`${MOCK_REPO_ORIGIN}/repo/v1/team`, () =>
            HttpResponse.json(
              { reason: 'A team with this name already exists' },
              { status: 409 },
            ),
          ),
          ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
