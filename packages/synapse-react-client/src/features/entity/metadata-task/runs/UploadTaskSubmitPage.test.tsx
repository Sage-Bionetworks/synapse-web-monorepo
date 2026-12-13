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
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  TaskSubmissionRequest,
  TaskSubmissionRequestConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  SIDECAR_CONTENT_TYPES,
  TASK_RUN_STATE_CONFIG,
  UPLOAD_ATTESTATION,
  VIEW_RUNS_LABEL,
} from '../utils/constants'
import {
  getSubmitToTaskPath,
  getTaskRunPath,
  getTaskRunsPath,
} from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'

vi.mock('@/components/file/upload/BasicFileHandleUpload', () => ({
  BasicFileHandleUpload: vi.fn(),
}))

const SIDECAR_FILE_HANDLE_ID = '9001'
const SIDECAR_FILE_NAME = 'batch-001.json'
const SELECTION_ERROR = 'Each file must be 1 GB or less.'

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
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { user: userEvent.setup(), router, queryClient }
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
      maxFileSizeBytes: 2 ** 30,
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
      concreteType:
        TaskSubmissionRequestConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_TaskSubmissionRequest,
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

  it("shows the reason the submission's job failed", async () => {
    const reason =
      "The sidecar's entry at /files/2 does not match the schema 'org.sagebionetworks-rapid.sidecar-1.0.0'."
    server.use(...getTaskRunHandlers({ submissionErrorMessage: reason }))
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

  it('stays on the page the contributor went to while the submission was validated', async () => {
    let finishValidation = () => {}
    const validated = new Promise<void>(resolve => {
      finishValidation = resolve
    })
    server.use(
      // Holds the job's status until the validation finishes, then falls through to its handler.
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/asynchronous/job/:jobId`,
        () => validated,
      ),
    )
    const { user, router, queryClient } = renderPage()
    await user.click(
      await screen.findByRole('button', { name: 'Upload sidecar' }),
    )
    await user.click(
      screen.getByRole('checkbox', { name: UPLOAD_ATTESTATION.text }),
    )
    await user.click(getSubmitButton())
    await user.click(screen.getByRole('button', { name: VIEW_RUNS_LABEL }))
    expect(router.state.location.pathname).toBe(
      getTaskRunsPath(MOCK_CURATION_TASK_ID),
    )

    // call under test
    finishValidation()

    const [submission] = queryClient.getMutationCache().getAll()
    await waitFor(() => expect(submission.state.status).toBe('success'))
    // Lets the mutation's observers be told, as they would navigate
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    expect(router.state.location.pathname).toBe(
      getTaskRunsPath(MOCK_CURATION_TASK_ID),
    )
  })
})
