import { getAllAccessRequirementHandlers } from '@/mocks/msw/handlers/accessRequirementHandlers'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import AccessRequirementsPage, {
  AccessRequirementsPageProps,
} from './AccessRequirementsPage'

const meta = {
  title: 'Governance/AccessRequirementsPage',
  component: AccessRequirementsPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN) },
  },
  args: {
    isAuthenticated: true,
    subject: { id: 'syn12664802', type: RestrictableObjectType.ENTITY },
  },
} satisfies Meta<AccessRequirementsPageProps & { isAuthenticated: boolean }>
export default meta
type Story = StoryObj<typeof meta>

export const EntityForAct: Story = {}

export const TeamForAct: Story = {
  args: {
    subject: { id: String(MOCK_TEAM_ID), type: RestrictableObjectType.TEAM },
  },
}

export const NoAccessRequirementsForAct: Story = {
  parameters: {
    msw: {
      handlers: {
        // Answers before the group's default entity AR handler
        accessRequirement: [
          http.get(
            `${MOCK_REPO_ORIGIN}/repo/v1/entity/:id/accessRequirement`,
            () => HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
          ),
          ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const EntityForUser: Story = {
  parameters: {
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN, false) },
  },
}

export const InvalidSubject: Story = {
  args: { subject: null },
}
