import { Meta, StoryObj } from '@storybook/react-vite'
import { fn, userEvent, expect, within } from 'storybook/test'
import { AddFilesDialog } from './AddFilesDialog'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'
import { ChatAttachment } from '../../utils/types'

function createAttachment(index: number): ChatAttachment {
  return {
    fileHandleId: String(index),
    fileName: `table-${index}.csv`,
    contentType: 'text/csv',
    sizeBytes: 1000,
  }
}

const meta = {
  title: 'Synapse/Chat/AddFilesDialog',
  component: AddFilesDialog,
  args: {
    open: true,
    attachments: [],
    attachmentPolicy: DEFAULT_CHAT_ATTACHMENT_POLICY,
    onClose: fn(),
    onAttachmentUploaded: fn(),
    onUploadStateChange: fn(),
  },
  parameters: {
    requireLogin: true,
    stack: 'mock',
  },
} satisfies Meta<typeof AddFilesDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const AtAttachmentLimit: Story = {
  args: {
    attachments: Array.from(
      { length: DEFAULT_CHAT_ATTACHMENT_POLICY.maxAttachments },
      (_, index) => createAttachment(index),
    ),
  },
}

/** Advice from the chat's context: a note with the limitations, and a warning about an attached file */
export const WithAttachmentAdvice: Story = {
  args: {
    attachments: [createAttachment(1)],
    attachmentAdvice: {
      notes: ['Grids work best under 1 million total cells.'],
      getWarning: files =>
        files.length > 0
          ? `${files[0].fileName} could make the grid too large.`
          : undefined,
    },
  },
}

export const ClientValidationError: Story = {
  play: async ({ canvasElement }) => {
    // DialogBase renders a MUI Dialog, which portals its content to document.body rather than
    // canvasElement, so the file input must be queried from the document.
    const canvas = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Click to upload')
    const fileInput =
      canvasElement.ownerDocument.body.querySelector<HTMLInputElement>(
        'input[type="file"][id=filesToUpload]',
      )!
    expect(fileInput).toBeInTheDocument()
    const oversizedFile = new File(
      [new Uint8Array(DEFAULT_CHAT_ATTACHMENT_POLICY.maxFileSizeBytes + 1)],
      'huge-file.txt',
      { type: 'text/plain' },
    )
    await userEvent.upload(fileInput, oversizedFile)
  },
}
