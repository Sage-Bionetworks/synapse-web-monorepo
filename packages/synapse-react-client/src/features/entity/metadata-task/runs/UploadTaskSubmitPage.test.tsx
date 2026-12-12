import {
  BasicFileHandleUpload,
  BasicFileHandleUploadProps,
} from '@/components/file/upload/BasicFileHandleUpload'
import {
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ID,
  MOCK_TASK_RUN_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getCurationTaskUrl,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { TaskSubmissionRequest } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  MAX_SIDECAR_BYTES,
  SIDECAR_CONTENT_TYPES,
  TASK_RUN_STATE_CONFIG,
  UPLOAD_ATTESTATION,
} from '../utils/constants'
import { getSubmitToTaskPath, getTaskRunPath } from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'

vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: vi.fn(),
}))

const SIDECAR_FILE_HANDLE_ID = '9001'
const SIDECAR_FILE_NAME = 'batch-001.json'
const SELECTION_ERROR = 'Each file must be 1 MB or less.'
const SUBMISSION_URL = `${getCurationTaskUrl()}/submission`

vi.mocked(BasicFileHandleUpload).mockImplementation(
  (props: BasicFileHandleUploadProps) => (
    <>
      <button
        onClick={() =>
          props.onFileUploadComplete?.(
            SIDECAR_FILE_HANDLE_ID,
            new File(['{"batchId":"batch-001"}'], SIDECAR_FILE_NAME),
          )
        }
      >
        Upload sidecar
      </button>
      <button
        onClick={() =>
          props.onValidationError?.({
            reason: 'fileTooLarge',
            message: SELECTION_ERROR,
          })
        }
      >
        Select a large file
      </button>
      <button onClick={() => props.onStateChange?.('UPLOADING')}>
        Start another upload
      </button>
    </>
  ),
)

const onSubmit =
  vi.fn<(taskId: number, request: TaskSubmissionRequest) => void>()

function renderPage() {
  const router = createMemoryRouter(getTaskRunRoutes(), {
    initialEntries: [getSubmitToTaskPath(MOCK_CURATION_TASK_ID)],
  })
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return { user: userEvent.setup(), router }
}

function getSubmitButton() {
  return screen.getByRole('button', { name: 'Submit' })
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    ...getCurationTaskHandlers({ bundle: createMockUploadTaskBundle() }),
    ...getTaskRunHandlers({ onSubmit }),
  )
})

describe('UploadTaskSubmitPage', () => {
  it('accepts only a JSON sidecar up to the size the server accepts', async () => {
    renderPage()

    await screen.findByText('Upload each batch with its sidecar.')
    expect(vi.mocked(BasicFileHandleUpload).mock.lastCall![0]).toMatchObject({
      allowMultipleUpload: false,
      acceptedContentTypes: SIDECAR_CONTENT_TYPES,
      maxFileSizeBytes: MAX_SIDECAR_BYTES,
    })
  })

  it('submits the uploaded sidecar with the attestation, then opens the new run', async () => {
    const { user, router } = renderPage()
    await user.click(
      await screen.findByRole('button', { name: 'Upload sidecar' }),
    )
    screen.getByText(SIDECAR_FILE_NAME)
    expect(getSubmitButton()).toBeDisabled()
    await user.click(
      screen.getByRole('checkbox', { name: UPLOAD_ATTESTATION.text }),
    )
    expect(getSubmitButton()).toBeEnabled()

    // call under test
    await user.click(getSubmitButton())

    await screen.findByRole('heading', { name: `Run ${MOCK_TASK_RUN_ID}` })
    expect(onSubmit).toHaveBeenCalledWith(MOCK_CURATION_TASK_ID, {
      sidecarFileHandleId: SIDECAR_FILE_HANDLE_ID,
      attestation: { accepted: true, textVersion: 'rapid-attestation-v1' },
    })
    expect(router.state.location.pathname).toBe(
      getTaskRunPath(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
    )
    screen.getByText(TASK_RUN_STATE_CONFIG.PENDING.label)
  })

  it('blocks Submit while another sidecar uploads', async () => {
    const { user } = renderPage()
    await user.click(
      await screen.findByRole('button', { name: 'Upload sidecar' }),
    )
    await user.click(
      screen.getByRole('checkbox', { name: UPLOAD_ATTESTATION.text }),
    )
    expect(getSubmitButton()).toBeEnabled()

    // call under test
    await user.click(
      screen.getByRole('button', { name: 'Start another upload' }),
    )

    expect(getSubmitButton()).toBeDisabled()
  })

  it('requires the attestation', async () => {
    const { user } = renderPage()

    // call under test
    await user.click(
      await screen.findByRole('button', { name: 'Upload sidecar' }),
    )

    expect(getSubmitButton()).toBeDisabled()
  })

  it('requires a sidecar', async () => {
    const { user } = renderPage()

    // call under test
    await user.click(
      await screen.findByRole('checkbox', { name: UPLOAD_ATTESTATION.text }),
    )

    expect(getSubmitButton()).toBeDisabled()
  })

  it('shows why a selected file was rejected', async () => {
    const { user } = renderPage()

    // call under test
    await user.click(
      await screen.findByRole('button', { name: 'Select a large file' }),
    )

    screen.getByText(SELECTION_ERROR)
  })

  it('shows the reason the server refused the submission', async () => {
    const reason =
      "The sidecar does not match the schema 'org.sagebionetworks-rapid.sidecar-1.0.0'."
    server.use(
      http.post(SUBMISSION_URL, () =>
        HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    const { user, router } = renderPage()
    await user.click(
      await screen.findByRole('button', { name: 'Upload sidecar' }),
    )
    await user.click(
      screen.getByRole('checkbox', { name: UPLOAD_ATTESTATION.text }),
    )

    // call under test
    await user.click(getSubmitButton())

    await screen.findByText(reason)
    await waitFor(() => expect(getSubmitButton()).toBeEnabled())
    expect(router.state.location.pathname).toBe(
      getSubmitToTaskPath(MOCK_CURATION_TASK_ID),
    )
  })
})
