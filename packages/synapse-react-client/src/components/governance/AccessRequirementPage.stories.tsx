import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_SUBMISSION_THREAD_ID } from '@/mocks/dataaccess/mockActReview'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { Route, Routes, useLocation } from 'react-router'
import AccessRequirementPage, {
  AccessRequirementPageProps,
} from './AccessRequirementPage'

const AR_ID = String(mockManagedACTAccessRequirement.id)

// Shows where the page sent the user, since the story has no page at that path
function RedirectTarget() {
  const { pathname } = useLocation()
  return <p>Redirected to {decodeURIComponent(pathname)}</p>
}

const meta = {
  title: 'Governance/AccessRequirementPage',
  component: AccessRequirementPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN) },
  },
  args: {
    isAuthenticated: true,
    place: { accessRequirementId: AR_ID },
  },
} satisfies Meta<AccessRequirementPageProps & { isAuthenticated: boolean }>
export default meta
type Story = StoryObj<typeof meta>

export const ForAct: Story = {}

export const ForUser: Story = {
  parameters: {
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN, false) },
  },
}

/** A reviewer following a notification email's thread link is sent to the submission in Data Access Management */
export const ThreadLinkForReviewer: Story = {
  args: {
    place: { accessRequirementId: AR_ID, threadId: MOCK_SUBMISSION_THREAD_ID },
  },
  render: args => (
    <Routes>
      <Route path="/" element={<AccessRequirementPage {...args} />} />
      <Route path="*" element={<RedirectTarget />} />
    </Routes>
  ),
}

export const InvalidId: Story = {
  args: { place: {} },
}
