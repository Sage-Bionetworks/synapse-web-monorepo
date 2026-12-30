import { getAllAccessRequirementHandlers } from '@/mocks/msw/handlers/accessRequirementHandlers'
import getAllTeamHandlers from '@/mocks/msw/handlers/teamHandlers'
import { getUserProfileHandlers } from '@/mocks/msw/handlers/userProfileHandlers'
import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import {
  JoinTeamSignedTokenConcreteTypeEnum,
  NotificationSettingsSignedTokenConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import SignedTokenPage, { SignedTokenPageProps } from './SignedTokenPage'

type SignedTokenPageStoryArgs = SignedTokenPageProps & {
  isAuthenticated?: boolean
}

const meta = {
  title: 'Synapse/Team/SignedTokenPage',
  component: SignedTokenPage,
  parameters: { stack: 'mock', withRouter: true },
} satisfies Meta<SignedTokenPageStoryArgs>
export default meta
type Story = StoryObj<SignedTokenPageStoryArgs>

export const Unsubscribe: Story = {
  args: {
    signedToken: encodeSignedToken({
      concreteType:
        NotificationSettingsSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_message_NotificationSettingsSignedToken,
      userId: String(MOCK_USER_ID),
      settings: { sendEmailNotifications: false },
    }),
  },
  parameters: {
    msw: {
      handlers: {
        userProfile: [
          http.put(`${MOCK_REPO_ORIGIN}/repo/v1/notificationSettings`, () =>
            HttpResponse.json({
              message: 'You have been unsubscribed from Synapse emails.',
            }),
          ),
          ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const JoinTeamFailed: Story = {
  args: {
    isAuthenticated: true,
    signedToken: encodeSignedToken({
      concreteType:
        JoinTeamSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_JoinTeamSignedToken,
      teamId: mockTeamData.id,
      memberId: String(MOCK_USER_ID),
    }),
  },
  parameters: {
    msw: {
      handlers: {
        accessRequirement: [
          http.get(
            `${MOCK_REPO_ORIGIN}/repo/v1/team/:teamId/accessRequirement`,
            () => HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
          ),
          ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
        ],
        team: [
          http.put(`${MOCK_REPO_ORIGIN}/repo/v1/teamMember`, () =>
            HttpResponse.json(
              { reason: 'The signed token has expired.' },
              { status: 403 },
            ),
          ),
          ...getAllTeamHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const UnsupportedToken: Story = {
  args: {
    signedToken: encodeSignedToken({
      concreteType:
        'org.sagebionetworks.repo.model.principal.EmailValidationSignedToken',
    }),
  },
}

export const InvalidToken: Story = {
  args: { signedToken: undefined },
}
