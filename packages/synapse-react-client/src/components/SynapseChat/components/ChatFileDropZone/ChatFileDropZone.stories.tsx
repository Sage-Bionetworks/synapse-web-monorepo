import { GRID_AGENT_ATTACHMENT_POLICY } from '@/components/DataGrid/components/GridAgentChat/GridAgentChat'
import { createFileOfSize } from '@/testutils/FileDragTestUtils'
import { Box, Typography } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn, within } from 'storybook/test'
import { ChatFileDropZone, ChatFileDropZoneProps } from './ChatFileDropZone'

const CHAT_LABEL = 'Chat'

/** A chat-sized panel that files are dropped on, as the grid's AI Assistant sidebar is */
function ChatPanel(props: ChatFileDropZoneProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  return (
    <Box
      component="section"
      aria-label={CHAT_LABEL}
      ref={setTarget}
      sx={{
        position: 'relative',
        width: 420,
        height: 560,
        p: 2,
        border: '1px solid',
        borderColor: 'grey.300',
      }}
    >
      <Typography>Drag files from your desktop over this page.</Typography>
      <ChatFileDropZone {...props} target={target} />
    </Box>
  )
}

const meta = {
  title: 'Synapse/Chat/ChatFileDropZone',
  component: ChatFileDropZone,
  render: args => <ChatPanel {...args} />,
  args: {
    target: null,
    attachmentPolicy: GRID_AGENT_ATTACHMENT_POLICY,
    currentAttachmentCount: 0,
    onDropFiles: fn(),
  },
} satisfies Meta<typeof ChatFileDropZone>
export default meta
type Story = StoryObj<typeof meta>

function getChat(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole('region', { name: CHAT_LABEL })
}

/**
 * Sends `element` a drag event of `files`, as if they were dragged from the desktop. Testing
 * Library's fireEvent can't, as a browser accepts only a real DataTransfer in a DragEvent and
 * fireEvent swaps in an empty one.
 */
function dispatchFileDrag(
  element: Element,
  type: 'dragenter' | 'drop',
  files: File[],
) {
  const dataTransfer = new DataTransfer()
  files.forEach(file => dataTransfer.items.add(file))
  element.dispatchEvent(
    new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
  )
}

export const DragFromDesktop: Story = {}

export const DraggingOverChat: Story = {
  play: ({ canvasElement }) => {
    const notes = new File([''], 'notes.txt', { type: 'text/plain' })
    dispatchFileDrag(getChat(canvasElement), 'dragenter', [notes])
  },
}

export const DroppedFileTooLarge: Story = {
  play: ({ canvasElement }) => {
    const chat = getChat(canvasElement)
    const scan = createFileOfSize(
      'scan.pdf',
      'application/pdf',
      GRID_AGENT_ATTACHMENT_POLICY.maxFileSizeBytes + 1,
    )
    dispatchFileDrag(chat, 'dragenter', [scan])
    dispatchFileDrag(chat, 'drop', [scan])
  },
}
