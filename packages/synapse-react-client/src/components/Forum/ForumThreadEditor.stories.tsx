import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { ForumThreadEditor } from './ForumThreadEditor'

const meta = {
  title: 'Synapse/ForumThreadEditor',
  component: ForumThreadEditor,
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const NewThread: Story = {
  args: {
    id: '123',
    isReply: false,
    isDialog: false,
    onClose: fn(),
  },
}

export const EditThreadDialog: Story = {
  args: {
    id: '123',
    isReply: false,
    initialTitle: 'An existing thread',
    initialText: 'The message of an existing thread',
    isDialog: true,
    openDialog: true,
    onClose: fn(),
  },
}

export const NewReply: Story = {
  args: {
    id: '123',
    isReply: true,
    isDialog: false,
    onClose: fn(),
  },
}

export const EditReplyDialog: Story = {
  args: {
    id: '456',
    isReply: true,
    initialText: 'An existing reply',
    isDialog: true,
    openDialog: true,
    onClose: fn(),
  },
}
