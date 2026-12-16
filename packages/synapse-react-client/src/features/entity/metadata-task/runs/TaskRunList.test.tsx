import {
  createMockExternalExecutionTaskBundle,
  createMockTaskRun,
  createMockTaskRunContext,
  createMockTaskRuns,
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ID,
  MOCK_NEXT_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getCurationTaskUrl,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { TASK_RUN_POLL_INTERVAL_MS } from '@/synapse-queries/curation/task/useTaskRun'
import {
  ExternalExecutionTaskPropertiesConcreteTypeEnum,
  TaskBundle,
  TaskRun,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  NO_TASK_RUNS_MESSAGE,
  START_RUN_LABEL,
  TASK_RUN_STATE_CONFIG,
} from '../utils/constants'
import { getTaskRunsPath } from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'

const TASK_URL = getCurationTaskUrl()

const runs = createMockTaskRuns()
const onStart = vi.fn()

function renderRuns(bundle: TaskBundle = createMockUploadTaskBundle()) {
  server.use(...getCurationTaskHandlers({ bundle }))
  const router = createMemoryRouter(getTaskRunRoutes(), {
    initialEntries: [getTaskRunsPath(MOCK_CURATION_TASK_ID)],
  })
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

/** Serves `getPage(n)` as the n-th request for the run list, whatever its page token. */
function serveRunListRequests(getPage: (request: number) => TaskRun[]) {
  let requests = 0
  server.use(
    http.post(`${TASK_URL}/run/list`, () =>
      HttpResponse.json({ page: getPage(requests++) }),
    ),
  )
  return () => requests
}

async function getRunRows() {
  await screen.findByRole('link', { name: String(runs[0].runId) })
  // The first row is the header.
  return screen.getAllByRole('row').slice(1)
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(...getTaskRunHandlers({ runs, onStart }))
})

describe('TaskRunList', () => {
  it("lists the task's runs newest first, with each run's state and progress", async () => {
    // call under test
    renderRuns()

    const rows = await getRunRows()
    expect(
      rows.map(row => within(row).getAllByRole('cell')[0].textContent),
    ).toEqual(runs.map(run => String(run.runId)))
    const [pending, running, needsAttention, completed] = rows.map(row =>
      within(row),
    )
    pending.getByText('Pending')
    pending.getByText('batch-004')
    running.getByText('Running')
    running.getByText('40% · registering the batch files')
    needsAttention.getByText('Needs Attention')
    needsAttention.getByText(/The executor answered 500 after 5 attempts/)
    completed.getByText('Completed')
    completed.getByText('Succeeded')
    completed.getByText('100% · published the report')
    for (const row of rows) {
      within(row).getByText('Submission')
    }
  })

  it('pages through the runs', async () => {
    server.use(...getTaskRunHandlers({ runs, pageSize: 3 }))
    const user = renderRuns()
    expect(await getRunRows()).toHaveLength(3)

    // call under test
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await screen.findByRole('link', { name: String(runs[3].runId) })
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(4)
  })

  it('opens a run', async () => {
    server.use(
      ...getTaskRunHandlers({
        runs,
        runContext: { ...createMockTaskRunContext(), run: runs[1] },
      }),
    )
    const user = renderRuns()

    // call under test
    await user.click(
      await screen.findByRole('link', { name: String(runs[1].runId) }),
    )

    await screen.findByRole('heading', { name: `Run ${runs[1].runId}` })
  })

  it('says when the task has no runs', async () => {
    server.use(...getTaskRunHandlers({ runs: [] }))

    // call under test
    renderRuns()

    await screen.findByText(NO_TASK_RUNS_MESSAGE)
  })

  it('shows the reason the runs could not be loaded', async () => {
    const reason = 'You lack READ access to the requested entity.'
    server.use(
      http.post(`${TASK_URL}/run/list`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )

    // call under test
    renderRuns()

    await screen.findByText(reason)
  })

  it('shows a run once when a run created since the first page shifts the next one', async () => {
    const [newest, middle, oldest] = runs
    server.use(
      http.post(`${TASK_URL}/run/list`, async ({ request }) => {
        const { nextPageToken } = (await request.json()) as {
          nextPageToken?: string
        }
        return HttpResponse.json(
          nextPageToken
            ? { page: [middle, oldest] }
            : { page: [newest, middle], nextPageToken: '2' },
        )
      }),
    )
    const user = renderRuns()
    await getRunRows()

    // call under test
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await screen.findByRole('link', { name: String(oldest.runId) })
    expect(
      screen.getAllByRole('link', { name: String(middle.runId) }),
    ).toHaveLength(1)
  })

  describe('polling', () => {
    const now = Date.parse(createMockTaskRun().modifiedOn!)
    const running = createMockTaskRun({ state: TaskRunState.RUNNING })
    const completed = createMockTaskRun({
      state: TaskRunState.COMPLETED,
      outcome: TaskRunOutcome.SUCCEEDED,
    })

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true, now })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('refreshes while a run on the first page is active', async () => {
      serveRunListRequests(request => [request === 0 ? running : completed])
      renderRuns()
      await screen.findByText(TASK_RUN_STATE_CONFIG.RUNNING.label)

      // call under test
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))

      await screen.findByText(TASK_RUN_STATE_CONFIG.COMPLETED.label)
    })

    it('does not refresh for an active run beyond the first page', async () => {
      const olderRunning = createMockTaskRun({
        runId: 1,
        state: TaskRunState.RUNNING,
      })
      let listRequests = 0
      server.use(
        http.post(`${TASK_URL}/run/list`, async ({ request }) => {
          listRequests++
          const { nextPageToken } = (await request.json()) as {
            nextPageToken?: string
          }
          return HttpResponse.json(
            nextPageToken
              ? { page: [olderRunning] }
              : { page: [completed], nextPageToken: '1' },
          )
        }),
      )
      const user = renderRuns()
      await user.click(await screen.findByRole('button', { name: 'Load more' }))
      await screen.findByText(TASK_RUN_STATE_CONFIG.RUNNING.label)
      expect(listRequests).toBe(2)

      // call under test
      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 3),
      )

      await waitFor(() => expect(listRequests).toBe(2))
    })
  })

  it('starts a run of an External Execution task for its run-as user, and opens it', async () => {
    const started = createMockTaskRun({ trigger: TaskRunTrigger.MANUAL })
    server.use(
      ...getTaskRunHandlers({
        runs,
        onStart,
        runContext: createMockTaskRunContext({
          trigger: TaskRunTrigger.MANUAL,
        }),
      }),
    )
    const user = renderRuns(createMockExternalExecutionTaskBundle())

    // call under test
    await user.click(
      await screen.findByRole('button', { name: START_RUN_LABEL }),
    )

    await screen.findByRole('heading', { name: `Run ${started.runId}` })
    expect(onStart).toHaveBeenCalledWith(MOCK_CURATION_TASK_ID)
    screen.getByText('Started manually')
  })

  it('shows the reason the server refused to start a run', async () => {
    const reason = "The executor 'rapid-samplesheet' is not registered."
    server.use(
      http.post(`${TASK_URL}/run`, () =>
        HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    const user = renderRuns(createMockExternalExecutionTaskBundle())

    // call under test
    await user.click(
      await screen.findByRole('button', { name: START_RUN_LABEL }),
    )

    await screen.findByText(reason)
    screen.getByRole('button', { name: START_RUN_LABEL })
  })

  it('offers no Start Run for an Upload Task', async () => {
    const bundle = createMockUploadTaskBundle()
    renderRuns(bundle)

    await screen.findByText(bundle.task!.dataType!)
    await getRunRows()
    expect(
      screen.queryByRole('button', { name: START_RUN_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('offers no Start Run to anyone but the run-as user', async () => {
    const bundle = createMockExternalExecutionTaskBundle({
      taskProperties: {
        concreteType:
          ExternalExecutionTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_ExternalExecutionTaskProperties,
        executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
        runAsPrincipalId: MOCK_USER_ID_2,
      },
    })
    renderRuns(bundle)

    await screen.findByText(bundle.task!.dataType!)
    await getRunRows()
    expect(
      screen.queryByRole('button', { name: START_RUN_LABEL }),
    ).not.toBeInTheDocument()
  })
})
