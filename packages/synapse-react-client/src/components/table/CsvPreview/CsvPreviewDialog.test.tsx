import {
  BasicFileHandleUpload,
  BasicFileHandleUploadProps,
} from '@/components/file/upload/BasicFileHandleUpload'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  getCsvPreviewHandlers,
  MOCK_CSV_PREVIEW_COLUMNS,
} from '@/mocks/msw/handlers/csvUploadHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CsvPreviewDialog, { CsvPreviewDialogProps } from './CsvPreviewDialog'

vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: vi.fn(),
}))

const MOCK_FILE_HANDLE_ID = 'mock-file-handle-id'
const MOCK_CSV_DESCRIPTOR = {
  separator: ',',
  quoteCharacter: '"',
  escapeCharacter: '\\',
  lineEnd: '\n',
  isFirstLineHeader: true,
}
const UPLOAD_INSTRUCTIONS = 'Upload one CSV file'
const ERROR_TITLE = 'The import failed'
const ERROR_MESSAGE = 'A column is missing'

const MOCK_CSV_FILE = new File(['name,age'], 'data.csv', { type: 'text/csv' })

vi.mocked(BasicFileHandleUpload).mockImplementation(
  ({
    onUploadingFilesChange,
    onFileUploadComplete,
  }: BasicFileHandleUploadProps) => (
    <>
      <button onClick={() => onUploadingFilesChange?.([MOCK_CSV_FILE])}>
        Start upload
      </button>
      <button
        onClick={() => {
          onFileUploadComplete?.(MOCK_FILE_HANDLE_ID, MOCK_CSV_FILE)
          onUploadingFilesChange?.([])
        }}
      >
        Upload
      </button>
    </>
  ),
)

describe('CsvPreviewDialog', () => {
  function renderComponent(props: Partial<CsvPreviewDialogProps> = {}) {
    return {
      user: userEvent.setup(),
      ...render(
        <CsvPreviewDialog
          open={true}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
          {...props}
        />,
        { wrapper: createWrapper(MOCK_CONTEXT_VALUE) },
      ),
    }
  }

  beforeEach(() => {
    server.use(...getCsvPreviewHandlers())
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  async function simulateFileUpload(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Upload' }))
    // Wait for COLUMN_PREVIEW step
    const confirmButton = await screen.findByRole('button', { name: 'Confirm' })
    // Confirm is enabled once the preview has loaded
    await waitFor(() => expect(confirmButton).toBeEnabled())
  }

  it('delegates to onConfirm with the uploaded file handle, suggested columns, and csv descriptor', async () => {
    const onConfirm = vi.fn()
    const { user } = renderComponent({ onConfirm })

    await simulateFileUpload(user)
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(onConfirm).toHaveBeenCalledWith(
      MOCK_FILE_HANDLE_ID,
      MOCK_CSV_PREVIEW_COLUMNS,
      MOCK_CSV_DESCRIPTOR,
    )
  })

  it('is titled "Upload CSV" by default, or with the given title', () => {
    const { rerender } = renderComponent()
    expect(
      screen.getByRole('dialog', { name: 'Upload CSV' }),
    ).toBeInTheDocument()

    rerender(
      <CsvPreviewDialog
        open={true}
        title="Upload a CSV"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('dialog', { name: 'Upload a CSV' }),
    ).toBeInTheDocument()
  })

  it('shows the upload instructions only until a file is uploaded', async () => {
    const { user } = renderComponent({
      uploadInstructions: <p>{UPLOAD_INSTRUCTIONS}</p>,
    })
    expect(screen.getByText(UPLOAD_INSTRUCTIONS)).toBeInTheDocument()

    await simulateFileUpload(user)

    expect(screen.queryByText(UPLOAD_INSTRUCTIONS)).not.toBeInTheDocument()
  })

  it('asks getFileWarning about the chosen CSV, with its column count once previewed, and shows the warning throughout', async () => {
    const getFileWarning = vi.fn(
      (_file: File, columnCount?: number) =>
        `Columns: ${columnCount ?? 'unknown'}`,
    )
    const { user } = renderComponent({ getFileWarning })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start upload' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Columns: unknown')
    expect(getFileWarning).toHaveBeenLastCalledWith(MOCK_CSV_FILE, undefined)

    await simulateFileUpload(user)

    expect(screen.getByRole('alert')).toHaveTextContent(
      `Columns: ${MOCK_CSV_PREVIEW_COLUMNS.length}`,
    )
    expect(getFileWarning).toHaveBeenLastCalledWith(
      MOCK_CSV_FILE,
      MOCK_CSV_PREVIEW_COLUMNS.length,
    )
  })

  it('shows an error message under its title, above the content', () => {
    renderComponent({ errorMessage: ERROR_MESSAGE, errorTitle: ERROR_TITLE })

    const alert = screen.getByRole('alert')
    expect(within(alert).getByText(ERROR_TITLE)).toBeInTheDocument()
    expect(within(alert).getByText(ERROR_MESSAGE)).toBeInTheDocument()
    expect(
      alert.compareDocumentPosition(
        screen.getByRole('button', { name: 'Upload' }),
      ),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
