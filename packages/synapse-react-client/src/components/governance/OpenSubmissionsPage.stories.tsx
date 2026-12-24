import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { getDataAccessSubmissionReviewHandlers } from '@/mocks/msw/handlers/dataAccessSubmissionHandlers'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import OpenSubmissionsPage from './OpenSubmissionsPage'

const OPEN_SUBMISSIONS_URL = `${MOCK_REPO_ORIGIN}/repo/v1/dataAccessSubmission/openSubmissions`

const meta = {
  title: 'Governance/OpenSubmissionsPage',
  component: OpenSubmissionsPage,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
    msw: {
      handlers: {
        ...getActMemberStorybookHandlers(MOCK_REPO_ORIGIN),
        dataAccessSubmission: [
          http.get(OPEN_SUBMISSIONS_URL, () =>
            HttpResponse.json({
              openSubmissionList: [
                {
                  accessRequirementId: String(
                    mockManagedACTAccessRequirement.id,
                  ),
                  numberOfSubmittedSubmission: 3,
                },
              ],
            }),
          ),
          ...getDataAccessSubmissionReviewHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
  args: { isAuthenticated: true },
} satisfies Meta<{ isAuthenticated: boolean }>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoOpenSubmissions: Story = {
  parameters: {
    msw: {
      handlers: {
        dataAccessSubmission: [
          http.get(OPEN_SUBMISSIONS_URL, () =>
            HttpResponse.json({ openSubmissionList: [] }),
          ),
          ...getDataAccessSubmissionReviewHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
