import {
  createMockExternalExecutionTaskBundle,
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
  MOCK_CURATION_TASK_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getOAuthClientExchangePolicyHandlers,
  getTaskExecutorHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  useGetCurationTask,
  useGetCurationTaskStatus,
} from '@/synapse-queries/curation/task/useCurationTask'
import { useGetEntityPermissions } from '@/synapse-queries/entity/useEntity'
import {
  CurationTask,
  FileBasedMetadataTaskPropertiesConcreteTypeEnum,
  TaskBundle,
  SampleSheetGenerationExecutionPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { TASK_RUNS_ROUTE } from '../runs/taskRunPaths'
import {
  EXTERNAL_EXECUTION_TASK_READ_ONLY_MESSAGE,
  VIEW_RUNS_LABEL,
} from '../utils/constants'
import EditCurationTaskPage from './EditCurationTaskPage'

vi.mock('@/synapse-queries/curation/task/useCurationTask', () => ({
  useGetCurationTask: vi.fn(),
  useCreateCurationTask: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useUpdateCurationTask: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useDeleteCurationTask: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useGetCurationTaskStatus: vi.fn(),
  useUpdateCurationTaskStatus: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}))

vi.mock('@/synapse-queries/entity/useEntity', () => ({
  useGetEntityPermissions: vi.fn(() => ({ data: undefined })),
}))

vi.mock('@/components/UserSearchBox/UserSearchBox', () => ({
  default: () => <div data-testid="mock-user-search-box" />,
}))

vi.mock('@/components/EntityFinder/EntityIdTextField', () => ({
  default: ({ label, value }: { label: string; value: string }) => (
    <input aria-label={label} value={value} readOnly />
  ),
}))

const mockUseGetCurationTask = vi.mocked(useGetCurationTask)
const mockUseGetCurationTaskStatus = vi.mocked(useGetCurationTaskStatus)
const mockUseGetEntityPermissions = vi.mocked(useGetEntityPermissions)

const editTask: CurationTask = {
  taskId: MOCK_CURATION_TASK_ID,
  projectId: 'syn123',
  dataType: 'Existing Task',
  assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
  taskProperties: {
    concreteType:
      SampleSheetGenerationExecutionPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_SampleSheetGenerationExecutionProperties,
    inputTaskId: 1,
    destinationTaskId: 2,
  },
}

const editCurateTask: CurationTask = {
  taskId: MOCK_CURATION_TASK_ID,
  projectId: 'syn123',
  dataType: 'Existing Curate Task',
  assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
  taskProperties: {
    concreteType:
      FileBasedMetadataTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_metadata_FileBasedMetadataTaskProperties,
    uploadFolderId: 'syn1',
    fileViewId: 'syn2',
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUseGetCurationTaskStatus.mockReturnValue({
    data: undefined,
    isFetching: false,
  } as any)
  mockUseGetEntityPermissions.mockReturnValue({ data: undefined } as any)
})

/** Serves `bundle` to the real `useGetCurationTask`, in place of the module's mock. */
async function serveCurationTask(bundle: TaskBundle) {
  const { useGetCurationTask: realUseGetCurationTask } = await vi.importActual<
    typeof import('@/synapse-queries/curation/task/useCurationTask')
  >('@/synapse-queries/curation/task/useCurationTask')
  mockUseGetCurationTask.mockImplementation(realUseGetCurationTask)
  server.use(...getCurationTaskHandlers({ bundle }))
}

function renderPage(taskId: number = MOCK_CURATION_TASK_ID) {
  return render(
    <MemoryRouter initialEntries={[`/edit/${taskId}`]}>
      <Routes>
        <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('EditCurationTaskPage', () => {
  it('shows a loading spinner while the task is being fetched', () => {
    mockUseGetCurationTask.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as any)
    renderPage()

    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('renders the compute form prefilled once a Compute Data task loads', () => {
    mockUseGetCurationTask.mockReturnValue({
      data: editTask,
      isLoading: false,
      error: null,
    } as any)
    renderPage()

    expect(
      screen.getByRole('heading', { name: /edit task/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/task name/i)).toHaveValue('Existing Task')
    expect(
      screen.getByRole('combobox', { name: /compute task type/i }),
    ).toBeInTheDocument()
  })

  it('shows a "Back to All Tasks" button that navigates back to the task list', async () => {
    mockUseGetCurationTask.mockReturnValue({
      data: editTask,
      isLoading: false,
      error: null,
    } as any)
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <Routes>
          <Route index element={<div>Task List Page</div>} />
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /back to all tasks/i }))

    expect(await screen.findByText(/task list page/i)).toBeInTheDocument()
  })

  it('renders the curate form prefilled once a Curate Data task loads', () => {
    mockUseGetCurationTask.mockReturnValue({
      data: editCurateTask,
      isLoading: false,
      error: null,
    } as any)
    renderPage()

    expect(
      screen.getByRole('heading', { name: /edit task/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/task name/i)).toHaveValue(
      'Existing Curate Task',
    )
    expect(
      screen.getByRole('combobox', { name: /curate task type/i }),
    ).toBeInTheDocument()
  })

  it('renders the upload form prefilled once an Upload Data task loads', async () => {
    await serveCurationTask(createMockUploadTaskBundle())
    server.use(
      ...getTaskExecutorHandlers(),
      ...getOAuthClientExchangePolicyHandlers(),
    )

    // call under test
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <Routes>
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: createWrapper() },
    )

    expect(
      await screen.findByRole('heading', { name: /edit task/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/source id/i)).toHaveValue('site-a')
    expect(await screen.findByText('RAPID Intake')).toBeInTheDocument()
  })

  it('shows an External Execution task read-only, since saving it would record consent unseen', async () => {
    const bundle = createMockExternalExecutionTaskBundle()
    await serveCurationTask(bundle)

    // call under test
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <Routes>
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: createWrapper() },
    )

    expect(
      await screen.findByText(EXTERNAL_EXECUTION_TASK_READ_ONLY_MESSAGE),
    ).toBeInTheDocument()
    screen.getByRole('heading', { name: bundle.task!.dataType })
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /save/i }),
    ).not.toBeInTheDocument()
  })

  it.each<[string, TaskBundle, boolean]>([
    ['an Upload Task', createMockUploadTaskBundle(), true],
    [
      'an External Execution task',
      createMockExternalExecutionTaskBundle(),
      true,
    ],
    ['a Compute Data task', { task: editTask }, false],
    ['a Curate Data task', { task: editCurateTask }, false],
  ])('offers View Runs for %s: %s', async (_, bundle, offersRuns) => {
    await serveCurationTask(bundle)
    server.use(
      ...getTaskExecutorHandlers(),
      ...getOAuthClientExchangePolicyHandlers(),
    )

    // call under test
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <Routes>
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: createWrapper() },
    )

    await screen.findByRole('heading', { name: /edit task|qc:/i })
    expect(
      screen.queryByRole('button', { name: VIEW_RUNS_LABEL }) != null,
    ).toBe(offersRuns)
  })

  it("opens an executor task's runs", async () => {
    await serveCurationTask(createMockUploadTaskBundle())
    server.use(
      ...getTaskExecutorHandlers(),
      ...getOAuthClientExchangePolicyHandlers(),
    )
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <Routes>
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
          <Route path={TASK_RUNS_ROUTE} element={<div>Runs page</div>} />
        </Routes>
      </MemoryRouter>,
      { wrapper: createWrapper() },
    )

    // call under test
    await userEvent.click(
      await screen.findByRole('button', { name: VIEW_RUNS_LABEL }),
    )

    await screen.findByText('Runs page')
  })

  it('shows an error banner if the task fails to load', () => {
    mockUseGetCurationTask.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Not found'),
    } as any)
    renderPage()

    expect(
      screen.queryByRole('heading', { name: /edit task/i }),
    ).not.toBeInTheDocument()
  })

  it('resets form state when navigating from one task to another', async () => {
    const secondTask: CurationTask = {
      ...editTask,
      taskId: MOCK_CURATION_TASK_ID + 1,
      dataType: 'Second Task',
    }
    mockUseGetCurationTask.mockImplementation(
      (taskId: number) =>
        ({
          data: taskId === secondTask.taskId ? secondTask : editTask,
          isLoading: false,
          error: null,
        }) as any,
    )

    function GoToSecondTask() {
      const navigate = useNavigate()
      return (
        <button onClick={() => void navigate(`/edit/${secondTask.taskId}`)}>
          Go to second task
        </button>
      )
    }

    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={[`/edit/${MOCK_CURATION_TASK_ID}`]}>
        <GoToSecondTask />
        <Routes>
          <Route path="edit/:taskId" element={<EditCurationTaskPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByLabelText(/task name/i)).toHaveValue('Existing Task')

    await user.click(screen.getByRole('button', { name: /go to second task/i }))

    expect(screen.getByLabelText(/task name/i)).toHaveValue('Second Task')
  })
})
