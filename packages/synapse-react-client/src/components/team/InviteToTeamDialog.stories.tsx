import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import InviteToTeamDialog from './InviteToTeamDialog'

const meta = {
  title: 'Synapse/Team/InviteToTeamDialog',
  component: InviteToTeamDialog,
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
} satisfies Meta<typeof InviteToTeamDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Inviting an email address asks the inviter to get certified */
export const UncertifiedInviter: Story = {
  parameters: {
    msw: {
      handlers: {
        certification: [
          getCurrentUserCertifiedValidatedHandler(
            MOCK_REPO_ORIGIN,
            false,
            false,
          ),
        ],
      },
    },
  },
}

/** Sending fails; the invitees not yet invited stay in the list */
export const InvitationFails: Story = {
  parameters: {
    msw: {
      handlers: {
        // MSW uses the first matching handler, so the failure goes before the team defaults
        team: [
          http.post(`${MOCK_REPO_ORIGIN}/repo/v1/membershipInvitation`, () =>
            HttpResponse.json(
              { reason: 'Invitation rejected' },
              { status: 400 },
            ),
          ),
          ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
