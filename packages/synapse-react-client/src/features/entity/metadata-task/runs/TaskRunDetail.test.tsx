import {
  createMockExternalExecutionTaskBundle,
  createMockTaskRun,
  createMockTaskRunContext,
  MOCK_CURATION_TASK_ID,
  MOCK_INPUT_RUN_ID,
  MOCK_INPUT_TASK_ID,
  MOCK_TASK_RUN_ID,
} from '@/mocks/curation/mockCurationTask'
import { EntityLinkProps } from '@/components/EntityLink'
import {
  getCurationTaskUrl,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { TASK_RUN_POLL_INTERVAL_MS } from '@/synapse-queries/curation/task/useTaskRun'
import {
  TaskRun,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  TASK_RUN_OUTCOME_CONFIG,
  TASK_RUN_STATE_CONFIG,
  TASK_RUN_TRIGGER_LABELS,
} from '../utils/constants'
import { getTaskRunPath, getTaskRunsPath } from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'

const RUN_URL = `${getCurationTaskUrl()}/run/:runId`

vi.mock(import('@/components/EntityLink'), async importOriginal => ({
  ...(await importOriginal()),
  EntityLink: ({ entity, versionNumber }: EntityLinkProps) => (
    <span>{`${entity as string}.${versionNumber}`}</span>
  ),
}))

function renderRun(runId = MOCK_TASK_RUN_ID) {
  const router = createMemoryRouter(getTaskRunRoutes(), {
    initialEntries: [getTaskRunPath(MOCK_CURATION_TASK_ID, runId)],
  })
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
}

describe('TaskRunDetail', () => {
  it("shows a submission's run, linking the stored sidecar at its version", async () => {
    server.use(...getTaskRunHandlers())

    // call under test
    renderRun()

    await screen.findByRole('heading', { name: `Run ${MOCK_TASK_RUN_ID}` })
    const run = createMockTaskRun()
    screen.getByText(TASK_RUN_STATE_CONFIG.PENDING.label)
    screen.getByText(TASK_RUN_TRIGGER_LABELS.SUBMISSION)
    screen.getByText(run.executorId!)
    screen.getByText(run.batchId!)
    screen.getByText(`${run.submissionEntityId}.${run.submissionVersionNumber}`)
    screen.getByText(run.attestationTextVersion!)
    expect(screen.queryByText('Input')).not.toBeInTheDocument()
  })

  it('refreshes the run until it completes', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: Date.parse(createMockTaskRun().modifiedOn!),
    })
    try {
      const states: Partial<TaskRun>[] = [
        { state: TaskRunState.PENDING },
        { state: TaskRunState.RUNNING, progress: 10, message: 'prepared' },
        {
          state: TaskRunState.COMPLETED,
          outcome: TaskRunOutcome.SUCCEEDED,
          progress: 90,
          message: 'publishing the report',
        },
      ]
      let requestCount = 0
      server.use(
        http.get(RUN_URL, () =>
          HttpResponse.json(
            createMockTaskRunContext(
              states[Math.min(requestCount++, states.length - 1)],
            ),
          ),
        ),
      )

      // call under test
      renderRun()

      await screen.findByText(TASK_RUN_STATE_CONFIG.PENDING.label)
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))
      await screen.findByText(TASK_RUN_STATE_CONFIG.RUNNING.label)
      screen.getByText('10% · prepared')
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))
      await screen.findByText(TASK_RUN_STATE_CONFIG.COMPLETED.label)
      screen.getByText(TASK_RUN_OUTCOME_CONFIG.SUCCEEDED.label)
      screen.getByText('100% · publishing the report')
      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 3),
      )
      expect(requestCount).toBe(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it("links a chained task's run to its input task and run", async () => {
    server.use(
      ...getTaskRunHandlers({
        runContext: {
          run: createMockTaskRun({
            trigger: TaskRunTrigger.ON_COMPLETED,
            submissionEntityId: undefined,
          }),
          task: createMockExternalExecutionTaskBundle().task,
        },
      }),
    )

    // call under test
    renderRun()

    const inputTask = await screen.findByRole('link', {
      name: `Task ${MOCK_INPUT_TASK_ID}`,
    })
    expect(inputTask).toHaveAttribute(
      'href',
      getTaskRunsPath(MOCK_INPUT_TASK_ID),
    )
    expect(
      screen.getByRole('link', { name: `Run ${MOCK_INPUT_RUN_ID}` }),
    ).toHaveAttribute(
      'href',
      getTaskRunPath(MOCK_INPUT_TASK_ID, MOCK_INPUT_RUN_ID),
    )
    screen.getByText(TASK_RUN_TRIGGER_LABELS.ON_COMPLETED)
    expect(screen.queryByText('Sidecar')).not.toBeInTheDocument()
  })

  it.each(Object.values(TaskRunOutcome))(
    'shows a completed run whose outcome is %s',
    async outcome => {
      server.use(
        ...getTaskRunHandlers({
          runContext: createMockTaskRunContext({
            state: TaskRunState.COMPLETED,
            outcome,
          }),
        }),
      )

      // call under test
      renderRun()

      await screen.findByText(TASK_RUN_OUTCOME_CONFIG[outcome].label)
    },
  )

  it('shows a state that this client does not know by its name', async () => {
    server.use(
      ...getTaskRunHandlers({
        runContext: createMockTaskRunContext({
          state: 'CANCELLED' as TaskRunState,
        }),
      }),
    )

    // call under test
    renderRun()

    await screen.findByText('CANCELLED')
  })

  it('shows the reason the run cannot be read', async () => {
    const reason = 'You lack READ access to the requested entity.'
    server.use(
      http.get(RUN_URL, () => HttpResponse.json({ reason }, { status: 403 })),
    )

    // call under test
    renderRun()

    await screen.findByText(reason)
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('rejects a run ID that is not a number', async () => {
    const router = createMemoryRouter(getTaskRunRoutes(), {
      initialEntries: [`/runs/${MOCK_CURATION_TASK_ID}/latest`],
    })

    // call under test
    render(<RouterProvider router={router} />, { wrapper: createWrapper() })

    await screen.findByText('Invalid task or run ID')
  })
})
