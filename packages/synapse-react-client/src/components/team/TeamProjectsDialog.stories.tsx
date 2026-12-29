import { mockTeamData } from '@/mocks/team/mockTeam'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import TeamProjectsDialog from './TeamProjectsDialog'

const meta = {
  title: 'Synapse/Team/TeamProjectsDialog',
  component: TeamProjectsDialog,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
  },
  args: {
    team: mockTeamData,
    open: true,
    onClose: fn(),
  },
} satisfies Meta<typeof TeamProjectsDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
