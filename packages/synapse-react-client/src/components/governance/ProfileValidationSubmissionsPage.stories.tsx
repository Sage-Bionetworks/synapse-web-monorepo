import { getVerificationSubmissionHandlers } from '@/mocks/msw/handlers/verificationSubmissionHandlers'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { VerificationStateEnum } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import ProfileValidationSubmissionsPage, {
  ProfileValidationSubmissionsPageProps,
} from './ProfileValidationSubmissionsPage'

const meta = {
  title: 'Governance/ProfileValidationSubmissionsPage',
  component: ProfileValidationSubmissionsPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
  },
  args: { isAuthenticated: true, filters: {} },
} satisfies Meta<
  ProfileValidationSubmissionsPageProps & { isAuthenticated: boolean }
>
export default meta
type Story = StoryObj<typeof meta>

export const AllSubmissions: Story = {}

export const FilteredByStateAndUser: Story = {
  args: {
    filters: {
      state: VerificationStateEnum.SUBMITTED,
      submitterId: String(MOCK_USER_ID_2),
    },
  },
}

export const NotAnActMember: Story = {
  parameters: {
    msw: {
      handlers: {
        verificationSubmission: [
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/verificationSubmission`, () =>
            HttpResponse.json(
              { reason: 'Only ACT members may list verification submissions' },
              { status: 403 },
            ),
          ),
          ...getVerificationSubmissionHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
