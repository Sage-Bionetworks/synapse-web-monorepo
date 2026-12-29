import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { Meta, StoryObj } from '@storybook/react-vite'
import ProfileProjectsArea, {
  ProfileProjectsAreaProps,
} from './ProfileProjectsArea'

type ProfileProjectsAreaStoryArgs = ProfileProjectsAreaProps & {
  isAuthenticated?: boolean
}

const meta = {
  title: 'Synapse/Profile/ProfileProjectsArea',
  component: ProfileProjectsArea,
  parameters: {
    stack: 'mock',
    requireLogin: true,
    withRouter: true,
  },
  args: {
    isAuthenticated: true,
    userId: String(MOCK_USER_ID),
    projectFilter: 'all',
  },
} satisfies Meta<ProfileProjectsAreaStoryArgs>
export default meta
type Story = StoryObj<typeof meta>

export const AllProjects: Story = {}

export const Favorites: Story = {
  args: { projectFilter: 'favorites' },
}
