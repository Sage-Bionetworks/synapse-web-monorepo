import {
  getSubmitToTaskPath,
  getTaskRunsPath,
} from '@/features/entity/metadata-task/runs/taskRunPaths'
import {
  createMockExternalExecutionTaskBundle,
  createMockTaskRun,
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
  MOCK_CURATION_TASK_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskUrl,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { TASK_RUN_POLL_INTERVAL_MS } from '@/synapse-queries/curation/task/useTaskRun'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  ListTaskRunRequest,
  TaskBundle,
  TaskRun,
  TaskRunOutcome,
  TaskRunState,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import CurationTaskCard from './CurationTaskCard'

function renderCard(taskBundle: TaskBundle) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <CurationTaskCard taskBundle={taskBundle} /> },
      { path: '*', element: null },
    ],
    { initialEntries: ['/'] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  // The action depends on whether the user is the assignee, which takes two queries to learn
  const settle = () => waitFor(() => expect(queryClient.isFetching()).toBe(0))
  return { user: userEvent.setup(), router, settle }
}

/** Serves `getRun(n)` as the latest run on the n-th request, and records each request. */
function serveLatestRun(getRun: (request: number) => TaskRun | undefined) {
  const requests: ListTaskRunRequest[] = []
  server.use(
    http.post(`${getCurationTaskUrl()}/run/list`, async ({ request }) => {
      const run = getRun(requests.length)
      requests.push((await request.json()) as ListTaskRunRequest)
      return HttpResponse.json({ page: run ? [run] : [] })
    }),
  )
  return requests
}

describe('ExecutorTaskCard', () => {
  beforeEach(() => {
    server.use(...getTaskRunHandlers({ runs: [] }))
  })

  it("shows the latest run's state in place of the task's status, asking for one run", async () => {
    const requests = serveLatestRun(() =>
      createMockTaskRun({
        state: TaskRunState.COMPLETED,
        outcome: TaskRunOutcome.SUCCEEDED,
      }),
    )

    // call under test
    renderCard(createMockUploadTaskBundle())

    await screen.findByText('Completed')
    screen.getByText('Succeeded')
    expect(screen.queryByText('Not Started')).not.toBeInTheDocument()
    expect(requests).toEqual([{ limit: 1 }])
  })

  it("shows the task's own status while it has no run", async () => {
    // call under test
    const { settle } = renderCard(createMockUploadTaskBundle())

    await settle()
    screen.getByText('Not Started')
  })

  it('refreshes the latest run while it is active', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: Date.parse(createMockTaskRun().modifiedOn!),
    })
    try {
      serveLatestRun(request =>
        createMockTaskRun({
          state: request === 0 ? TaskRunState.RUNNING : TaskRunState.COMPLETED,
        }),
      )
      renderCard(createMockUploadTaskBundle())
      await screen.findByText('Running')

      // call under test
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))

      await screen.findByText('Completed')
    } finally {
      vi.useRealTimers()
    }
  })

  it("lets an Upload Task's assignee submit a batch", async () => {
    const { user, router } = renderCard(
      createMockUploadTaskBundle({
        assigneePrincipalId: MOCK_USER_ID.toString(),
      }),
    )
    screen.getByText('Upload')

    // call under test
    await user.click(
      await screen.findByRole('button', { name: /Submit a Batch/ }),
    )

    expect(router.state.location.pathname).toBe(
      getSubmitToTaskPath(MOCK_CURATION_TASK_ID),
    )
  })

  it("opens an Upload Task's runs for anyone but its assignee", async () => {
    const { user, router, settle } = renderCard(
      createMockUploadTaskBundle({
        assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
      }),
    )
    await settle()

    // call under test
    await user.click(await screen.findByRole('button', { name: /View Runs/ }))

    expect(router.state.location.pathname).toBe(
      getTaskRunsPath(MOCK_CURATION_TASK_ID),
    )
    expect(
      screen.queryByRole('button', { name: /Submit a Batch/ }),
    ).not.toBeInTheDocument()
  })

  it("opens an External Execution task's runs, even for its assignee", async () => {
    const { user, router, settle } = renderCard(
      createMockExternalExecutionTaskBundle({
        assigneePrincipalId: MOCK_USER_ID.toString(),
      }),
    )
    screen.getByText('External Execution')
    await settle()

    // call under test
    await user.click(await screen.findByRole('button', { name: /View Runs/ }))

    expect(router.state.location.pathname).toBe(
      getTaskRunsPath(MOCK_CURATION_TASK_ID),
    )
  })
})
