import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { Meta, StoryObj } from '@storybook/react-vite'
import ProfileProjectsArea from './ProfileProjectsArea'

const meta = {
  title: 'Synapse/Profile/ProfileProjectsArea',
  component: ProfileProjectsArea,
  parameters: {
    requireLogin: true,
    withRouter: true,
  },
  args: {
    userId: String(MOCK_USER_ID),
    projectFilter: 'all',
  },
} satisfies Meta<typeof ProfileProjectsArea>
export default meta
type Story = StoryObj<typeof meta>

export const AllProjects: Story = {}

export const Favorites: Story = {
  args: { projectFilter: 'favorites' },
}
