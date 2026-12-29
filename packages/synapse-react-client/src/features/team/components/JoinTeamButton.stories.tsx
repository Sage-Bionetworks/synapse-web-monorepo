import { mockSelfSignAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  getAccessRequirementsBoundToTeamHandler,
  getAllAccessRequirementHandlers,
} from '@/mocks/msw/handlers/accessRequirementHandlers'
import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { MOCK_TEAM_ID_4 } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { TeamMembershipStatus } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import JoinTeamButton, {
  JOIN_TEXT,
  JoinTeamButtonProps,
} from './JoinTeamButton'

const meta = {
  title: 'Features/Team/JoinTeamButton',
  component: JoinTeamButton,
  parameters: { stack: 'mock' },
  args: {
    isAuthenticated: true,
    teamId: String(MOCK_TEAM_ID_4),
    onJoined: fn(),
    onPendingChange: fn(),
  },
} satisfies Meta<JoinTeamButtonProps & { isAuthenticated: boolean }>

export default meta
type Story = StoryObj<typeof meta>

function membershipStatusHandlers(status: Partial<TeamMembershipStatus>) {
  return [
    http.get(
      `${MOCK_REPO_ORIGIN}/repo/v1/team/:teamId/member/:memberId/membershipStatus`,
      ({ params }) =>
        HttpResponse.json({
          teamId: params.teamId,
          userId: params.memberId,
          isMember: false,
          hasOpenInvitation: false,
          hasOpenRequest: false,
          canJoin: false,
          membershipApprovalRequired: false,
          hasUnmetAccessRequirement: false,
          canSendEmail: false,
          ...status,
        }),
    ),
    ...getAllTeamHandlers(MOCK_REPO_ORIGIN, []),
  ]
}

const noRequirements = [
  getAccessRequirementsBoundToTeamHandler(MOCK_REPO_ORIGIN, []),
  ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
]

export const CanJoin: Story = {
  parameters: {
    msw: {
      handlers: {
        accessRequirement: noRequirements,
        team: membershipStatusHandlers({ canJoin: true }),
      },
    },
  },
}

/** Join first shows the team's access requirements */
export const WithAccessRequirements: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The loading button is replaced by the enabled one once the membership status loads
    const joinButton = await waitFor(
      async () => {
        const button = canvas.getByRole('button', { name: JOIN_TEXT })
        await expect(button).toBeEnabled()
        return button
      },
      { timeout: 10000 },
    )
    await userEvent.click(joinButton)
    await within(canvasElement.ownerDocument.body).findByRole('dialog')
  },
  parameters: {
    msw: {
      handlers: {
        accessRequirement: [
          getAccessRequirementsBoundToTeamHandler(MOCK_REPO_ORIGIN, [
            mockSelfSignAccessRequirement,
          ]),
          ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
        ],
        team: membershipStatusHandlers({ hasUnmetAccessRequirement: true }),
      },
    },
  },
}

export const ApprovalRequired: Story = {
  parameters: {
    msw: {
      handlers: {
        accessRequirement: noRequirements,
        team: membershipStatusHandlers({ membershipApprovalRequired: true }),
      },
    },
  },
}

export const RequestSent: Story = {
  parameters: {
    msw: {
      handlers: {
        accessRequirement: noRequirements,
        team: membershipStatusHandlers({ hasOpenRequest: true }),
      },
    },
  },
}
