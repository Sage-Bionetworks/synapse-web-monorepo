import {
  mockDeletedDiscussionThreadBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { DiscussionThread } from './DiscussionThread'

const meta = {
  title: 'Synapse/DiscussionThread',
  component: DiscussionThread,
  parameters: {
    stack: 'mock',
  },
  args: {
    threadId: mockDiscussionThreadBundle.id,
    limit: 30,
    onShowAllReplies: fn(),
    onDeletedOrRestored: fn(),
    getReplyUrl: (replyId: string) =>
      `${window.location.origin}${window.location.pathname}?replyid=${replyId}`,
  },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const DiscussionThreadDemo: Story = {}

export const Moderator: Story = {
  args: {
    canModerate: true,
  },
}

export const LinkedReply: Story = {
  args: {
    replyId: mockDiscussionReplyBundle2.id,
  },
}

export const DeletedThread: Story = {
  args: {
    threadId: mockDeletedDiscussionThreadBundle.id,
    canModerate: true,
  },
}
