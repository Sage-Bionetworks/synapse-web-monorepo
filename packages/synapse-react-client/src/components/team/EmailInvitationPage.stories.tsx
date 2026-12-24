import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { MembershipInvtnSignedTokenConcreteTypeEnum } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import EmailInvitationPage from './EmailInvitationPage'

const signedToken = encodeSignedToken({
  concreteType:
    MembershipInvtnSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_MembershipInvtnSignedToken,
  membershipInvitationId: '77',
})

const invitationHandlers = [
  http.post(`${MOCK_REPO_ORIGIN}/repo/v1/membershipInvitation/:id`, () =>
    HttpResponse.json({
      id: '77',
      teamId: String(MOCK_TEAM_ID),
      inviteeEmail: 'invitee@example.com',
      message: 'We would love for you to join our team!',
      createdBy: String(MOCK_USER_ID_2),
    }),
  ),
  ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
]

/** Signed out, the page shows the invitation and asks the user to register or sign in. Signed in, it joins the team. */
const meta = {
  title: 'Synapse/Team/EmailInvitationPage',
  component: EmailInvitationPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: { team: invitationHandlers } },
  },
  args: { signedToken },
} satisfies Meta<typeof EmailInvitationPage>
export default meta
type Story = StoryObj<typeof meta>

export const Invitation: Story = {}

export const InvalidLink: Story = {
  args: { signedToken: 'not-a-token' },
}
