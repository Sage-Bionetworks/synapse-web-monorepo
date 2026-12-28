import { mockChatAttachment } from '@/mocks/chat/mockChat'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatInputArea } from './ChatInputArea'

const meta = {
  title: 'Synapse/Chat/ChatInputArea',
  component: ChatInputArea,
  args: {
    onValueChange: fn(),
    attachments: [],
    onRemoveAttachment: fn(),
    onSend: fn(),
    canSend: true,
    onAddFilesClick: fn(),
    placeholder: 'Message SynapseChat',
    attachmentPolicy: DEFAULT_CHAT_ATTACHMENT_POLICY,
  },
  render: function Render(args) {
    // ChatInputArea controls its text value and attachments externally -- trivial useState
    // wrappers are enough to demo it in isolation, without an agent session or chat MSW handlers.
    // The Add files dialog belongs to SynapseChat; see its WithAttachments story.
    const [value, setValue] = useState(args.value)
    const [attachments, setAttachments] = useState(args.attachments)
    return (
      <ChatInputArea
        {...args}
        value={value}
        onValueChange={newValue => {
          setValue(newValue)
          args.onValueChange(newValue)
        }}
        attachments={attachments}
        onRemoveAttachment={fileHandleId => {
          setAttachments(prev =>
            prev.filter(a => a.fileHandleId !== fileHandleId),
          )
          args.onRemoveAttachment(fileHandleId)
        }}
      />
    )
  },
} satisfies Meta<typeof ChatInputArea>
export default meta
type Story = StoryObj<typeof meta>

function mockAttachments(fileNames: string[]) {
  return fileNames.map(fileName => mockChatAttachment({ fileName }))
}

export const Empty: Story = {
  args: { value: '' },
}

export const Typed: Story = {
  args: { value: 'What files are attached to this project?' },
}

/** While a message is being sent or answered: nothing can be sent, and the attachments are locked */
export const Disabled: Story = {
  args: {
    value: 'Waiting for a session...',
    allowAttachments: true,
    attachments: mockAttachments(['report.pdf']),
    canSend: false,
    canEditAttachments: false,
  },
}

/** The upload and send icons used while the GRID_AGENT_SIDEBAR feature flag is on */
export const RefreshedDesign: Story = {
  args: { value: '', allowAttachments: true, refreshedDesign: true },
}

export const OneAttachment: Story = {
  args: {
    value: '',
    allowAttachments: true,
    attachments: mockAttachments(['report.pdf']),
  },
}

export const ThreeAttachments: Story = {
  args: {
    value: '',
    allowAttachments: true,
    attachments: mockAttachments(['a.txt', 'b.txt', 'c.txt']),
  },
}

/**
 * The composer's inner content is 480px wide; a 4th chip is intentionally left partially
 * offscreen -- the container relies on default browser horizontal-scroll behavior rather than
 * a custom scrollbar (per the Figma designer's annotation).
 */
export const FourthAttachmentOverflows: Story = {
  args: {
    value: '',
    allowAttachments: true,
    attachments: mockAttachments(['a.txt', 'b.txt', 'c.txt', 'd.txt']),
  },
  decorators: [
    Story => (
      <div style={{ width: '480px' }}>
        <Story />
      </div>
    ),
  ],
}

/**
 * While an attachment uploads, the chat can't send, so Send is disabled. Files can still be added
 * and removed.
 */
export const Uploading: Story = {
  args: {
    value: 'hello',
    allowAttachments: true,
    attachments: mockAttachments(['report.pdf']),
    canSend: false,
  },
}
