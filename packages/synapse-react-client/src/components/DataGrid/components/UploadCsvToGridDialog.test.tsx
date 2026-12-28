import {
  BasicFileHandleUpload,
  BasicFileHandleUploadProps,
} from '@/components/file/upload/BasicFileHandleUpload'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { AsyncJobFailure } from '@/mocks/msw/handlers/asyncJobHandlers'
import {
  getCsvPreviewHandlers,
  getGridCsvImportHandlers,
  MOCK_CSV_PREVIEW_COLUMNS,
  MOCK_GRID_CSV_IMPORT_RESPONSE,
} from '@/mocks/msw/handlers/csvUploadHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { GridCsvImportRequest } from '@sage-bionetworks/synapse-client'
import {
  MOCK_GRID_SIZE,
  MOCK_GRID_SIZE_AT_CELL_LIMIT,
} from '@/mocks/grid/mockGridSize'
import { GRID_CELL_LIMIT, GridSize } from '../utils/gridCellUsage'
import {
  ESTIMATED_BYTES_PER_TABLE_CELL,
  getGridCsvImportSizeWarning,
  GRID_CELL_LIMIT_ADVICE,
} from '../utils/gridUploadSizeWarning'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import UploadCsvToGridDialog, {
  CSV_IMPORT_ERROR_TITLE,
  CSV_IMPORT_PROGRESS_MESSAGE,
  CSV_IMPORT_PROGRESS_TITLE,
  CSV_UPLOAD_LIMITATIONS,
  getUpdateMessage,
  UPLOAD_CSV_DIALOG_TITLE,
} from './UploadCsvToGridDialog'

vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: vi.fn(),
}))
vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const mockDisplayToast = vi.mocked(displayToast)

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const GRID_SESSION_ID = 'session123'
const FILE_HANDLE_ID = 'somefilehandleid'
const IMPORT_ERROR_REASON = 'Column "species" is not in the grid'

const CSV_FILE = new File(['name,age'], 'data.csv', { type: 'text/csv' })
// The file the fake uploader uploads, which a test can swap
let fileToUpload = CSV_FILE

function mockFileUpload({
  onUploadingFilesChange,
  onFileUploadComplete,
}: BasicFileHandleUploadProps) {
  return (
    <>
      <button onClick={() => onUploadingFilesChange?.([fileToUpload])}>
        Simulate CSV uploading
      </button>
      <button onClick={() => onUploadingFilesChange?.([])}>
        Simulate CSV upload failed
      </button>
      <button
        onClick={() => {
          // The uploader lists the file as done only after this callback
          onFileUploadComplete?.(FILE_HANDLE_ID, fileToUpload)
          onUploadingFilesChange?.([])
        }}
      >
        Simulate CSV upload
      </button>
    </>
  )
}

/** Holds the import until `releaseImport` is called, and records the requests that start it */
function holdImport() {
  const { promise: importReleased, resolve: releaseImport } =
    Promise.withResolvers<void>()
  const importRequests: GridCsvImportRequest[] = []
  server.use(
    // Returning nothing passes the request on to the import handlers, which start the job
    http.post(
      `${repoOrigin}/repo/v1/grid/import/csv/async/start`,
      async ({ request }) => {
        importRequests.push(
          (await request.clone().json()) as GridCsvImportRequest,
        )
        await importReleased
      },
    ),
  )
  return { releaseImport, importRequests }
}

function renderDialog(gridSize: GridSize = MOCK_GRID_SIZE) {
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onComplete = vi.fn()
  const renderWith = (size: GridSize) => (
    <UploadCsvToGridDialog
      gridSessionId={GRID_SESSION_ID}
      gridSize={size}
      open={true}
      onClose={onClose}
      onComplete={onComplete}
    />
  )
  const { rerender } = render(renderWith(gridSize), {
    wrapper: createWrapper(),
  })
  return {
    user,
    onClose,
    onComplete,
    changeGridSize: (size: GridSize) => rerender(renderWith(size)),
  }
}

function findUploadCsvDialog() {
  return screen.findByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE })
}

/** Waits for the uploaded CSV's preview, where the user confirms */
async function waitForPreview(dialog: HTMLElement) {
  const confirmButton = await within(dialog).findByRole('button', {
    name: 'Confirm',
  })
  await waitFor(() => expect(confirmButton).toBeEnabled())
}

function queryUploadCsvDialog() {
  return screen.queryByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE })
}

function queryProgressDialog() {
  return screen.queryByRole('dialog', { name: CSV_IMPORT_PROGRESS_TITLE })
}

/** Uploads a CSV and confirms its preview, which starts the import */
async function uploadAndConfirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'Simulate CSV upload' }),
  )
  const confirmButton = await screen.findByRole('button', { name: 'Confirm' })
  await waitFor(() => expect(confirmButton).toBeEnabled())
  await user.click(confirmButton)
}

describe('UploadCsvToGridDialog', () => {
  beforeEach(() => {
    fileToUpload = CSV_FILE
    vi.mocked(BasicFileHandleUpload).mockImplementation(mockFileUpload)
    server.use(...getCsvPreviewHandlers(repoOrigin))
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('describes a single CSV file before one is uploaded', async () => {
    renderDialog()

    const dialog = await findUploadCsvDialog()
    CSV_UPLOAD_LIMITATIONS.forEach(limitation => {
      expect(within(dialog).getByText(limitation)).toBeInTheDocument()
    })
  })

  it('lists the cell limit among its limitations', async () => {
    renderDialog()

    const dialog = await findUploadCsvDialog()
    expect(within(dialog).getByText(GRID_CELL_LIMIT_ADVICE)).toBeInTheDocument()
  })

  describe('with a grid at the cell limit', () => {
    const SIZE_WARNING = getGridCsvImportSizeWarning(
      MOCK_GRID_SIZE_AT_CELL_LIMIT,
      CSV_FILE,
    )!

    it('warns about a CSV that could take the grid past the limit, from its upload through its preview', async () => {
      expect(SIZE_WARNING).toBeDefined()
      const { user } = renderDialog(MOCK_GRID_SIZE_AT_CELL_LIMIT)
      const dialog = await findUploadCsvDialog()
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()

      await user.click(
        within(dialog).getByRole('button', { name: 'Simulate CSV uploading' }),
      )
      expect(within(dialog).getByRole('alert')).toHaveTextContent(SIZE_WARNING)

      await user.click(
        within(dialog).getByRole('button', { name: 'Simulate CSV upload' }),
      )
      await waitForPreview(dialog)
      expect(within(dialog).getByRole('alert')).toHaveTextContent(SIZE_WARNING)
    })

    it('stops warning once the uploader no longer lists the file as uploading, as when it fails', async () => {
      const { user } = renderDialog(MOCK_GRID_SIZE_AT_CELL_LIMIT)
      const dialog = await findUploadCsvDialog()
      await user.click(
        within(dialog).getByRole('button', { name: 'Simulate CSV uploading' }),
      )
      expect(within(dialog).getByRole('alert')).toBeInTheDocument()

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Simulate CSV upload failed',
        }),
      )

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    })

    it('warns about a CSV whatever type the browser reports for it', async () => {
      // Browsers on Windows with Excel installed report a CSV as an Excel file
      fileToUpload = new File(['name,age'], 'data.csv', {
        type: 'application/vnd.ms-excel',
      })
      const { user } = renderDialog(MOCK_GRID_SIZE_AT_CELL_LIMIT)
      const dialog = await findUploadCsvDialog()

      await user.click(
        within(dialog).getByRole('button', { name: 'Simulate CSV uploading' }),
      )

      expect(within(dialog).getByRole('alert')).toHaveTextContent(SIZE_WARNING)
    })
  })

  it('does not warn about a CSV that the grid has room for', async () => {
    const { user } = renderDialog(MOCK_GRID_SIZE)
    const dialog = await findUploadCsvDialog()

    await user.click(
      within(dialog).getByRole('button', { name: 'Simulate CSV upload' }),
    )

    await waitForPreview(dialog)
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('starts warning when the grid grows while the dialog is open', async () => {
    const { user, changeGridSize } = renderDialog(MOCK_GRID_SIZE)
    const dialog = await findUploadCsvDialog()
    await user.click(
      within(dialog).getByRole('button', { name: 'Simulate CSV upload' }),
    )
    await waitForPreview(dialog)
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()

    changeGridSize(MOCK_GRID_SIZE_AT_CELL_LIMIT)

    expect(within(dialog).getByRole('alert')).toBeInTheDocument()
  })

  it("counts a narrow CSV's rows at the grid's width once its preview has its columns", async () => {
    // A grid at half the limit, 50 columns wide
    const wideGrid: GridSize = {
      rowCount: GRID_CELL_LIMIT / 2 / 50,
      columnCount: 50,
    }
    // The CSV's own cells would fit, but it has MOCK_CSV_PREVIEW_COLUMNS' 2 columns, so each of
    // its rows takes 25 times as many grid cells
    const csvCellCount = GRID_CELL_LIMIT / 10
    fileToUpload = new File(['name,age'], 'data.csv', { type: 'text/csv' })
    Object.defineProperty(fileToUpload, 'size', {
      value: csvCellCount * ESTIMATED_BYTES_PER_TABLE_CELL,
    })
    const { user } = renderDialog(wideGrid)
    const dialog = await findUploadCsvDialog()

    await user.click(
      within(dialog).getByRole('button', { name: 'Simulate CSV uploading' }),
    )
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: 'Simulate CSV upload' }),
    )
    await waitForPreview(dialog)
    expect(MOCK_CSV_PREVIEW_COLUMNS).toHaveLength(2)
    expect(within(dialog).getByRole('alert')).toBeInTheDocument()
  })

  it('shows its progress while the import runs, then the row counts in a toast', async () => {
    server.use(...getGridCsvImportHandlers(repoOrigin))
    const { releaseImport, importRequests } = holdImport()
    const { user, onComplete } = renderDialog()

    await uploadAndConfirm(user)

    const progressDialog = await screen.findByRole('dialog', {
      name: CSV_IMPORT_PROGRESS_TITLE,
    })
    expect(
      within(progressDialog).getByText(CSV_IMPORT_PROGRESS_MESSAGE),
    ).toBeInTheDocument()
    expect(within(progressDialog).getByRole('progressbar')).toBeInTheDocument()
    await waitFor(() => expect(queryUploadCsvDialog()).not.toBeInTheDocument())
    expect(importRequests).toHaveLength(1)
    expect(importRequests[0]).toMatchObject({
      concreteType: 'org.sagebionetworks.repo.model.grid.GridCsvImportRequest',
      sessionId: GRID_SESSION_ID,
      fileHandleId: FILE_HANDLE_ID,
      schema: MOCK_CSV_PREVIEW_COLUMNS,
      csvDescriptor: { separator: ',' },
    })

    releaseImport()

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getUpdateMessage(MOCK_GRID_CSV_IMPORT_RESPONSE),
      'success',
    )
  })

  it('returns to the preview with a summary and the detail of a failed import, so it can be confirmed again', async () => {
    server.use(
      ...getGridCsvImportHandlers(
        repoOrigin,
        () =>
          new AsyncJobFailure(400, {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: IMPORT_ERROR_REASON,
          }),
      ),
    )
    const { user, onComplete } = renderDialog()

    await uploadAndConfirm(user)

    const alert = await within(
      await screen.findByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE }),
    ).findByRole('alert')
    expect(within(alert).getByText(CSV_IMPORT_ERROR_TITLE)).toBeInTheDocument()
    expect(within(alert).getByText(IMPORT_ERROR_REASON)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled()
    await waitFor(() => expect(queryProgressDialog()).not.toBeInTheDocument())
    expect(onComplete).not.toHaveBeenCalled()
    expect(mockDisplayToast).not.toHaveBeenCalled()
  })

  describe('getUpdateMessage', () => {
    const response = {
      concreteType: 'org.sagebionetworks.repo.model.grid.GridCsvImportResponse',
    } as const

    it.each([
      [
        { updatedCount: 4, createdCount: 2 },
        'Success! Updated 4 rows, added 2 rows',
      ],
      [{ updatedCount: 3, createdCount: 0 }, 'Success! Updated 3 rows'],
      [{ updatedCount: 0, createdCount: 5 }, 'Success! Added 5 rows'],
      [
        { updatedCount: 1, createdCount: 1 },
        'Success! Updated 1 row, added 1 row',
      ],
      [{ updatedCount: 1234, createdCount: 0 }, 'Success! Updated 1,234 rows'],
      [
        { updatedCount: 0, createdCount: 0 },
        'Success! No rows were updated or added.',
      ],
      [{}, 'Success! No rows were updated or added.'],
    ])('describes %o as "%s"', (counts, expected) => {
      expect(getUpdateMessage({ ...response, ...counts })).toBe(expected)
    })
  })
})
