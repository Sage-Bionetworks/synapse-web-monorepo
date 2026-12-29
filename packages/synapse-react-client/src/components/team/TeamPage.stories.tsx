import { MOCK_TEAM_ID, MOCK_TEAM_ID_2 } from '@/mocks/team/mockTeam'
import { Meta, StoryObj } from '@storybook/react-vite'
import TeamPage from './TeamPage'

const meta = {
  title: 'Synapse/Team/TeamPage',
  component: TeamPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
  },
  args: { teamId: String(MOCK_TEAM_ID) },
} satisfies Meta<typeof TeamPage>
export default meta
type Story = StoryObj<typeof meta>

/** The mock user manages this team, so the page shows its pending requests and invitations */
export const ManagedTeam: Story = {}

/** A team the mock user may join */
export const OtherTeam: Story = {
  args: { teamId: String(MOCK_TEAM_ID_2) },
}
