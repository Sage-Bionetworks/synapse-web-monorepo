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

function mockFileUpload({ onFileUploadComplete }: BasicFileHandleUploadProps) {
  return (
    <button
      onClick={() =>
        onFileUploadComplete?.(
          FILE_HANDLE_ID,
          new File(['name,age'], 'data.csv', { type: 'text/csv' }),
        )
      }
    >
      Simulate CSV upload
    </button>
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

function renderDialog() {
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onComplete = vi.fn()
  render(
    <UploadCsvToGridDialog
      gridSessionId={GRID_SESSION_ID}
      open={true}
      onClose={onClose}
      onComplete={onComplete}
    />,
    { wrapper: createWrapper() },
  )
  return { user, onClose, onComplete }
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
    vi.mocked(BasicFileHandleUpload).mockImplementation(mockFileUpload)
    server.use(...getCsvPreviewHandlers(repoOrigin))
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('describes a single CSV file before one is uploaded', async () => {
    renderDialog()

    const dialog = await screen.findByRole('dialog', {
      name: UPLOAD_CSV_DIALOG_TITLE,
    })
    CSV_UPLOAD_LIMITATIONS.forEach(limitation => {
      expect(within(dialog).getByText(limitation)).toBeInTheDocument()
    })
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
