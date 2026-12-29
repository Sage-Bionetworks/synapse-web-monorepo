import { getUserProfileHandlers } from '@/mocks/msw/handlers/userProfileHandlers'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  mockUserBundle,
  mockUserBundle2,
  mockUserProfileData,
} from '@/mocks/user/mock_user_profile'
import { USER_ID_BUNDLE } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { UserBundle } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { UserProfileDetails } from './UserProfileDetails'

/** Overrides the `userProfile` handler group so every user ID gets `bundle` */
function userProfileHandlersWithBundle(bundle: UserBundle) {
  return {
    userProfile: [
      http.get(`${MOCK_REPO_ORIGIN}${USER_ID_BUNDLE(':id')}`, () =>
        HttpResponse.json(bundle),
      ),
      ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
    ],
  }
}

const meta = {
  title: 'Synapse/Profile/UserProfileDetails',
  component: UserProfileDetails,
  parameters: { stack: 'mock' },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Owner: Story = {
  args: { userId: MOCK_USER_ID.toString(), isOwner: true },
  parameters: {
    msw: {
      handlers: userProfileHandlersWithBundle({
        ...mockUserBundle,
        userProfile: {
          ...mockUserProfileData,
          emails: ['second@example.org', mockUserProfileData.email],
        },
      }),
    },
  },
}

export const OtherUser: Story = {
  args: { userId: MOCK_USER_ID_2.toString(), isOwner: false },
}

export const NotCertifiedOrValidated: Story = {
  args: { userId: MOCK_USER_ID_2.toString(), isOwner: false },
  parameters: {
    msw: {
      handlers: userProfileHandlersWithBundle({
        ...mockUserBundle2,
        isCertified: false,
        isVerified: false,
      }),
    },
  },
}
