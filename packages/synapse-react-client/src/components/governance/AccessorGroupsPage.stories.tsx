import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { getAccessorGroupHandlers } from '@/mocks/msw/handlers/accessorGroupHandlers'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import AccessorGroupsPage, {
  AccessorGroupsPageProps,
} from './AccessorGroupsPage'

const meta = {
  title: 'Governance/AccessorGroupsPage',
  component: AccessorGroupsPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN) },
  },
  args: { isAuthenticated: true, filters: {} },
} satisfies Meta<AccessorGroupsPageProps & { isAuthenticated: boolean }>
export default meta
type Story = StoryObj<typeof meta>

/** Every group, a page at a time, with revoke, notifications and CSV export */
export const AllGroups: Story = {}

/** Filters from the URL show the selected user and the access requirement toggle */
export const Filtered: Story = {
  args: {
    filters: {
      accessRequirementId: mockAccessorGroups[0].accessRequirementId,
      submitterId: String(MOCK_USER_ID),
      expiresBefore: Date.parse('2028-01-01T00:00:00.000Z'),
    },
  },
}

export const NotAuthorized: Story = {
  parameters: {
    msw: {
      handlers: {
        accessorGroup: [
          http.post(`${MOCK_REPO_ORIGIN}/repo/v1/accessApproval/group`, () =>
            HttpResponse.json(
              { reason: 'Only ACT members may list accessor groups.' },
              { status: 403 },
            ),
          ),
          ...getAccessorGroupHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
