import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import LeaveTeamDialog from './LeaveTeamDialog'

const meta = {
  title: 'Synapse/Team/LeaveTeamDialog',
  component: LeaveTeamDialog,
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
} satisfies Meta<typeof LeaveTeamDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const LeaveFails: Story = {
  parameters: {
    msw: {
      handlers: {
        // MSW uses the first matching handler, so the failure goes before the team defaults
        team: [
          http.delete(
            `${MOCK_REPO_ORIGIN}/repo/v1/team/:id/member/:memberId`,
            () =>
              HttpResponse.json(
                { reason: 'The last team manager may not leave the team' },
                { status: 403 },
              ),
          ),
          ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
