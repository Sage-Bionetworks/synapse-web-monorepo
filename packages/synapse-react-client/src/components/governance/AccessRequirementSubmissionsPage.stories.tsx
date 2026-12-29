import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  mockApprovedSubmission,
  mockRejectedSubmission,
  mockSubmittedSubmission,
} from '@/mocks/dataaccess/MockSubmission'
import { getDataAccessSubmissionReviewHandlers } from '@/mocks/msw/handlers/dataAccessSubmissionHandlers'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import AccessRequirementSubmissionsPage, {
  AccessRequirementSubmissionsPageProps,
} from './AccessRequirementSubmissionsPage'

const SUBMISSIONS_URL = `${MOCK_REPO_ORIGIN}/repo/v1/accessRequirement/:id/submissions`

const meta = {
  title: 'Governance/AccessRequirementSubmissionsPage',
  component: AccessRequirementSubmissionsPage,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
    msw: {
      handlers: {
        ...getActMemberStorybookHandlers(MOCK_REPO_ORIGIN),
        dataAccessSubmission: [
          http.post(SUBMISSIONS_URL, () =>
            HttpResponse.json({
              results: [
                mockSubmittedSubmission,
                mockApprovedSubmission,
                mockRejectedSubmission,
              ],
            }),
          ),
          ...getDataAccessSubmissionReviewHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
  args: {
    isAuthenticated: true,
    filters: {
      accessRequirementId: String(mockManagedACTAccessRequirement.id),
    },
  },
} satisfies Meta<
  AccessRequirementSubmissionsPageProps & { isAuthenticated: boolean }
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoSubmissions: Story = {
  parameters: {
    msw: {
      handlers: {
        dataAccessSubmission: [
          http.post(SUBMISSIONS_URL, () => HttpResponse.json({ results: [] })),
          ...getDataAccessSubmissionReviewHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const NotAllowed: Story = {
  parameters: {
    msw: {
      handlers: {
        dataAccessSubmission: [
          http.post(SUBMISSIONS_URL, () =>
            HttpResponse.json(
              { reason: 'Only ACT may review data access submissions' },
              { status: 403 },
            ),
          ),
          ...getDataAccessSubmissionReviewHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const InvalidAccessRequirementId: Story = {
  args: { filters: {} },
}
