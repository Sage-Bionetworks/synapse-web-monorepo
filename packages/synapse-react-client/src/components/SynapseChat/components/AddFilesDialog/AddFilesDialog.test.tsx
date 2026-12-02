import {
  BasicFileHandleUpload,
  BasicFileHandleUploadProps,
} from '@/components/file/upload/BasicFileHandleUpload'
import { FileSelectionError } from '@/components/file/upload/validateFileSelection'
import { getAttachmentErrorMessage } from '@/components/SynapseChat/utils/attachmentLabels'
import { ChatAttachmentPolicy } from '@/components/SynapseChat/utils/types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AddFilesDialog, AddFilesDialogProps } from './AddFilesDialog'

vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: vi.fn(),
}))

const mockBasicFileHandleUpload = vi.mocked(BasicFileHandleUpload)

const MOCK_FILE = new File(['contents'], 'report.pdf', {
  type: 'application/pdf',
})
const MOCK_ERROR: FileSelectionError = {
  reason: 'fileTooLarge',
  message: 'Each file must be 50 MB or less.',
}

const TEST_POLICY: ChatAttachmentPolicy = {
  maxAttachments: 5,
  maxFileSizeBytes: 50 * 1024 * 1024,
  acceptedContentTypes: ['application/pdf', 'application/json'],
  listedContentTypes: ['application/pdf'],
}

function mockUploadPanel(props: BasicFileHandleUploadProps) {
  return (
    <div>
      <button
        onClick={() => props.onFileUploadComplete?.('9999999', MOCK_FILE)}
      >
        Simulate upload complete
      </button>
      <button onClick={() => props.onStateChange?.('UPLOADING')}>
        Simulate uploading
      </button>
      <button onClick={() => props.onValidationError?.(MOCK_ERROR)}>
        Simulate validation error
      </button>
    </div>
  )
}

function renderComponent(propOverrides: Partial<AddFilesDialogProps> = {}) {
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onAttachmentUploaded = vi.fn()
  const onUploadStateChange = vi.fn()
  render(
    <AddFilesDialog
      open={true}
      onClose={onClose}
      currentAttachmentCount={0}
      attachmentPolicy={TEST_POLICY}
      onAttachmentUploaded={onAttachmentUploaded}
      onUploadStateChange={onUploadStateChange}
      {...propOverrides}
    />,
  )
  return { user, onClose, onAttachmentUploaded, onUploadStateChange }
}

describe('AddFilesDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockBasicFileHandleUpload.mockImplementation(mockUploadPanel)
  })

  it('renders the title, the policy limitations, and Cancel/Done actions', () => {
    renderComponent()

    expect(screen.getByText('Add files')).toBeInTheDocument()
    expect(screen.getByText('Limitations')).toBeInTheDocument()
    expect(
      screen.getByText('5 files maximum, up to 50 MB per file'),
    ).toBeInTheDocument()
    expect(screen.getByText('Allowed file types: pdf')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
  })

  it('uses the given title', () => {
    renderComponent({ title: 'Send Files to Curie' })

    expect(
      screen.getByRole('dialog', { name: 'Send Files to Curie' }),
    ).toBeInTheDocument()
  })

  it('configures BasicFileHandleUpload with the attachment policy', () => {
    renderComponent({ currentAttachmentCount: 3 })

    const props = mockBasicFileHandleUpload.mock
      .calls[0][0] as BasicFileHandleUploadProps
    expect(props.allowMultipleUpload).toBe(true)
    expect(props.disableFolderUpload).toBe(true)
    expect(props.acceptedContentTypes).toEqual([
      'application/pdf',
      'application/json',
    ])
    expect(props.maxFileSizeBytes).toBe(50 * 1024 * 1024)
    expect(props.maxFiles).toBe(5)
    expect(props.currentFileCount).toBe(3)
  })

  it('calls onClose when Cancel is clicked', async () => {
    const { user, onClose } = renderComponent()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('calls onClose when Done is clicked', async () => {
    const { user, onClose } = renderComponent()

    await user.click(screen.getByRole('button', { name: 'Done' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('builds a ChatAttachment and reports it via onAttachmentUploaded when a file finishes uploading', async () => {
    const { user, onAttachmentUploaded } = renderComponent()

    await user.click(
      screen.getByRole('button', { name: 'Simulate upload complete' }),
    )

    expect(onAttachmentUploaded).toHaveBeenCalledExactlyOnceWith({
      fileHandleId: '9999999',
      fileName: 'report.pdf',
      contentType: 'application/pdf',
      sizeBytes: MOCK_FILE.size,
    })
  })

  it('forwards uploader state changes via onUploadStateChange', async () => {
    const { user, onUploadStateChange } = renderComponent()

    await user.click(screen.getByRole('button', { name: 'Simulate uploading' }))

    expect(onUploadStateChange).toHaveBeenCalledExactlyOnceWith('UPLOADING')
  })

  it('shows a validation error reported by BasicFileHandleUpload as the chat’s title and broken limit', async () => {
    const { user } = renderComponent()

    await user.click(
      screen.getByRole('button', { name: 'Simulate validation error' }),
    )

    const { title, detail } = getAttachmentErrorMessage(
      MOCK_ERROR.reason,
      TEST_POLICY,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(title)
    expect(alert).toHaveTextContent(detail)
    expect(alert).not.toHaveTextContent(MOCK_ERROR.message)
  })

  it('does not show a validation error by default', () => {
    renderComponent()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
