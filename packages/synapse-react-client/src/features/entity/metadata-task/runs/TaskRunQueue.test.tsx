import {
  createMockTaskRun,
  createMockTaskRunContext,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TRACE_ID,
  MOCK_TRACEPARENT,
} from '@/mocks/curation/mockCurationTask'
import {
  getTaskRunHandlers,
  getTaskRunQueueHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import {
  TASK_RUN_IDLE_POLL_INTERVAL_MS,
  TASK_RUN_POLL_INTERVAL_MS,
} from '@/synapse-queries/curation/task/useTaskRun'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_GROUP_HEADERS_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TaskRun, TaskRunState } from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  ALL_TASK_RUN_STATES_LABEL,
  NO_QUEUED_TASK_RUNS_MESSAGE,
  TASK_RUN_QUEUE_STATE_LABEL,
  TASK_RUN_STATE_CONFIG,
} from '../utils/constants'
import { getTaskRunPath, getTaskRunsPath } from './taskRunPaths'
import { TaskRunQueue } from './TaskRunQueue'
import { getTaskRunRoutes } from './taskRunRoutes'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const QUEUE_URL = `${REPO_ORIGIN}/repo/v1/curation/run/list`
const runAs = MOCK_USER_ID.toString()
const submittedBy = MOCK_USER_ID_2.toString()

/** A run whose users are both known to the mock server. */
function run(overrides: Partial<TaskRun>) {
  return createMockTaskRun({ runAs, submittedBy, ...overrides })
}

// Two tasks' runs, two in each of two states, newest first
const runs = [
  run({
    runId: 14,
    taskId: 1,
    state: TaskRunState.NEEDS_ATTENTION,
    batchId: 'batch-014',
    attestationTextVersion: 'rapid-attestation-v1',
    traceparent: MOCK_TRACEPARENT,
  }),
  run({
    runId: 13,
    taskId: 2,
    state: TaskRunState.RUNNING,
    batchId: 'batch-013',
    executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
  }),
  run({
    runId: 12,
    taskId: 2,
    state: TaskRunState.NEEDS_ATTENTION,
    batchId: 'batch-012',
    executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
  }),
  run({
    runId: 11,
    taskId: 1,
    state: TaskRunState.RUNNING,
    batchId: 'batch-011',
  }),
]
const onListQueue = vi.fn()

function renderQueue() {
  const router = createMemoryRouter(
    [{ path: '/', element: <TaskRunQueue /> }, ...getTaskRunRoutes()],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

async function getRunRows(firstRunId: number) {
  await screen.findByRole('link', { name: String(firstRunId) })
  // The first row is the header.
  return screen.getAllByRole('row').slice(1)
}

function getRunIds(rows: HTMLElement[]) {
  return rows.map(row => within(row).getAllByRole('cell')[1].textContent)
}

async function chooseState(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
) {
  await user.click(
    screen.getByRole('combobox', { name: TASK_RUN_QUEUE_STATE_LABEL }),
  )
  await user.click(screen.getByRole('option', { name: label }))
}

/** Serves `getPage(n)` as the n-th request for the queue, whatever its state or page token. */
function serveQueueRequests(getPage: (request: number) => TaskRun[]) {
  let requests = 0
  server.use(
    http.post(QUEUE_URL, () =>
      HttpResponse.json({ page: getPage(requests++) }),
    ),
  )
  return () => requests
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    ...getTaskRunQueueHandlers({ runs, onListQueue }),
    ...getTaskRunHandlers(),
  )
})

describe('TaskRunQueue', () => {
  it('lists the runs that need attention, with their task, executor, users, attestation, batch and trace', async () => {
    // call under test
    renderQueue()

    const rows = await getRunRows(14)
    expect(rows).toHaveLength(2)
    expect(onListQueue).toHaveBeenCalledWith({
      state: TaskRunState.NEEDS_ATTENTION,
    })
    const [first, second] = rows.map(row => within(row))
    expect(first.getByRole('link', { name: '1' })).toHaveAttribute(
      'href',
      getTaskRunsPath(1),
    )
    expect(first.getByRole('link', { name: '14' })).toHaveAttribute(
      'href',
      getTaskRunPath(1, 14),
    )
    first.getByText(TASK_RUN_STATE_CONFIG.NEEDS_ATTENTION.label)
    first.getByText(runs[0].executorId!)
    await first.findByText('First Last')
    first.getByText('John Doe')
    first.getByText('rapid-attestation-v1')
    first.getByText('batch-014')
    first.getByText(MOCK_TRACE_ID)
    second.getByRole('link', { name: '12' })
    second.getByText(MOCK_NEXT_TASK_EXECUTOR_ID)
    second.getByText('batch-012')
  })

  it("fetches a page's users in one batch, and none that an earlier page fetched", async () => {
    const batches: string[][] = []
    server.use(
      ...getTaskRunQueueHandlers({ runs, pageSize: 1 }),
      // Records the batch, then falls through to the default handler.
      http.get(`${REPO_ORIGIN}${USER_GROUP_HEADERS_BATCH}`, ({ request }) => {
        batches.push(
          new URL(request.url).searchParams.get('ids')!.split(',').toSorted(),
        )
      }),
    )
    const user = renderQueue()
    await screen.findByText('John Doe')
    expect(batches).toEqual([[runAs, submittedBy].toSorted()])

    // call under test
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await screen.findByRole('link', { name: '12' })
    expect(screen.getAllByText('John Doe')).toHaveLength(2)
    expect(batches).toHaveLength(1)
  })

  it.each<[string, string, TaskRunState | undefined, string[]]>([
    [
      'in the state chosen',
      TASK_RUN_STATE_CONFIG.RUNNING.label,
      TaskRunState.RUNNING,
      ['13', '11'],
    ],
    [
      'in every state',
      ALL_TASK_RUN_STATES_LABEL,
      undefined,
      ['14', '13', '12', '11'],
    ],
  ])('lists the runs %s', async (_, label, state, runIds) => {
    const user = renderQueue()
    await getRunRows(14)

    // call under test
    await chooseState(user, label)

    await waitFor(async () =>
      expect(getRunIds(await getRunRows(Number(runIds[0])))).toEqual(runIds),
    )
    expect(onListQueue).toHaveBeenLastCalledWith(state ? { state } : {})
  })

  it('pages through the runs', async () => {
    server.use(...getTaskRunQueueHandlers({ runs, pageSize: 1 }))
    const user = renderQueue()
    expect(await getRunRows(14)).toHaveLength(1)

    // call under test
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await screen.findByRole('link', { name: '12' })
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(2)
  })

  it('opens a run', async () => {
    server.use(
      ...getTaskRunHandlers({
        runContext: { ...createMockTaskRunContext(), run: runs[0] },
      }),
    )
    const user = renderQueue()

    // call under test
    await user.click(await screen.findByRole('link', { name: '14' }))

    await screen.findByRole('heading', { name: 'Run 14' })
  })

  it('says when no run is in the state', async () => {
    server.use(...getTaskRunQueueHandlers({ runs: [] }))

    // call under test
    renderQueue()

    await screen.findByText(NO_QUEUED_TASK_RUNS_MESSAGE)
  })

  it('shows the reason the runs could not be loaded', async () => {
    const reason = 'Only the Access and Compliance Team may list every run.'
    server.use(
      http.post(QUEUE_URL, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )

    // call under test
    renderQueue()

    await screen.findByText(reason)
  })

  describe('refresh', () => {
    const now = Date.parse('2026-12-02T00:01:00.000Z')
    const needsAttention = createMockTaskRun({
      runId: 14,
      state: TaskRunState.NEEDS_ATTENTION,
      modifiedOn: new Date(now).toISOString(),
    })

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true, now })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('refreshes often while a run on the first page is active', async () => {
      const running = createMockTaskRun({
        runId: 14,
        state: TaskRunState.RUNNING,
        modifiedOn: new Date(now).toISOString(),
      })
      serveQueueRequests(request => [request === 0 ? running : needsAttention])
      renderQueue()
      await screen.findByText(TASK_RUN_STATE_CONFIG.RUNNING.label)

      // call under test
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))

      await waitFor(() =>
        expect(
          screen.queryByText(TASK_RUN_STATE_CONFIG.RUNNING.label),
        ).not.toBeInTheDocument(),
      )
    })

    it('refreshes the runs that need attention rarely, since runs move into it on their own', async () => {
      const getRequests = serveQueueRequests(request =>
        request === 0 ? [] : [needsAttention],
      )
      renderQueue()
      await screen.findByText(NO_QUEUED_TASK_RUNS_MESSAGE)

      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_IDLE_POLL_INTERVAL_MS - 1000),
      )
      expect(getRequests()).toBe(1)

      // call under test
      await act(() => vi.advanceTimersByTimeAsync(1000))

      await screen.findByRole('link', { name: '14' })
      expect(getRequests()).toBe(2)
    })
  })
})
