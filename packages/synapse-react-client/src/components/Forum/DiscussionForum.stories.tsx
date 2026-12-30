import {
  mockDiscussionThreadBundle,
  MOCK_FORUM_ID,
} from '@/mocks/discussion/mock_discussion'
import mockProject from '@/mocks/entity/mockProject'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import { Meta, StoryObj } from '@storybook/react-vite'
import { ComponentProps } from 'react'
import DiscussionForum from './DiscussionForum'

type StoryArgs = ComponentProps<typeof DiscussionForum> & {
  /** Whether the story's user is signed in */
  isAuthenticated: boolean
}

const meta = {
  title: 'Synapse/Forum/DiscussionForum',
  component: DiscussionForum,
  parameters: { stack: 'mock', withRouter: true },
  argTypes: { isAuthenticated: { control: { type: 'boolean' } } },
  args: {
    forumId: MOCK_FORUM_ID,
    projectId: mockProject.id,
    location: {},
    getPath: location => getDiscussionPath(mockProject.id, location),
    isAuthenticated: true,
  },
} satisfies Meta<StoryArgs>
export default meta
type Story = StoryObj<StoryArgs>

export const Populated: Story = {}

export const Anonymous: Story = {
  args: { isAuthenticated: false },
}

export const DeletedThreadsShown: Story = {
  args: { showDeletedThreads: true },
}

export const Thread: Story = {
  args: { location: { threadId: mockDiscussionThreadBundle.id } },
}
