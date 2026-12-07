import { Meta, StoryObj } from '@storybook/react-vite'
import { fn, userEvent, expect, within } from 'storybook/test'
import { AddFilesDialog } from './AddFilesDialog'
import { DEFAULT_CHAT_ATTACHMENT_POLICY } from '../../utils/constants'

const meta = {
  title: 'Synapse/Chat/AddFilesDialog',
  component: AddFilesDialog,
  args: {
    open: true,
    currentAttachmentCount: 0,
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
    currentAttachmentCount: DEFAULT_CHAT_ATTACHMENT_POLICY.maxAttachments,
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
