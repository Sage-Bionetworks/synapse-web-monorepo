import {
  createMockExternalExecutionTaskBundle,
  createMockTaskExecutorRegistration,
  createMockTaskRun,
  createMockTaskRunContext,
  createMockTaskRunEvents,
  MOCK_CURATION_TASK_ID,
  MOCK_INPUT_RUN_ID,
  MOCK_INPUT_TASK_ID,
  MOCK_TASK_RUN_ID,
  MOCK_TRACE_ID,
  MOCK_TRACEPARENT,
  MOCK_XRAY_TRACE_URL_TEMPLATE,
} from '@/mocks/curation/mockCurationTask'
import { EntityLinkProps } from '@/components/EntityLink'
import {
  getCurationTaskUrl,
  getTaskExecutorHandlers,
  getTaskRunEventHandlers,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { getCurationTaskExecutorsFlagOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { getCurrentUserACTMemberHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  TASK_RUN_IDLE_AFTER_MS,
  TASK_RUN_IDLE_POLL_INTERVAL_MS,
  TASK_RUN_POLL_INTERVAL_MS,
} from '@/synapse-queries/curation/task/useTaskRun'
import {
  TaskRun,
  TaskRunEvent,
  TaskRunEventType,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
} from '@sage-bionetworks/synapse-client'
import { QueryClient } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  CANCEL_RUN_DIALOG_TITLE,
  CANCEL_RUN_LABEL,
  TASK_RUN_EVENT_TYPE_LABELS,
  TASK_RUN_EVENTS_TITLE,
  TASK_RUN_FIELD_LABELS,
  TASK_RUN_OUTCOME_CONFIG,
  TASK_RUN_STATE_CONFIG,
  TASK_RUN_TRIGGER_LABELS,
} from '../utils/constants'
import { getTaskRunPath, getTaskRunsPath } from './taskRunPaths'
import { getTaskRunRoutes } from './taskRunRoutes'
import { getTraceUrl } from './traceContext'

const RUN_URL = `${getCurationTaskUrl()}/run/:runId`

vi.mock(import('@/components/EntityLink'), async importOriginal => ({
  ...(await importOriginal()),
  EntityLink: ({ entity, versionNumber }: EntityLinkProps) => (
    <span>{`${entity as string}.${versionNumber}`}</span>
  ),
}))

function showTaskExecutorsFeatures() {
  server.use(getCurationTaskExecutorsFlagOverride(true))
}

async function findTimeline() {
  return (await screen.findByRole('heading', { name: TASK_RUN_EVENTS_TITLE }))
    .parentElement!
}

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
    expect(
      screen.queryByText(TASK_RUN_FIELD_LABELS.traceparent),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: TASK_RUN_EVENTS_TITLE }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['its W3C trace ID', 'https://traces.example.org/trace/{traceId}'],
    ['its X-Ray trace ID', MOCK_XRAY_TRACE_URL_TEMPLATE],
  ])(
    "links the run's trace to its executor's trace view by %s",
    async (_, traceUrlTemplate) => {
      server.use(
        ...getTaskRunHandlers({
          runContext: createMockTaskRunContext({
            traceparent: MOCK_TRACEPARENT,
          }),
        }),
        ...getTaskExecutorHandlers({
          executors: [createMockTaskExecutorRegistration({ traceUrlTemplate })],
        }),
      )

      // call under test
      renderRun()

      expect(
        await screen.findByRole('link', { name: MOCK_TRACE_ID }),
      ).toHaveAttribute('href', getTraceUrl(traceUrlTemplate, MOCK_TRACEPARENT))
    },
  )

  it("shows the run's trace ID unlinked when its executor has no trace URL template", async () => {
    server.use(
      ...getTaskRunHandlers({
        runContext: createMockTaskRunContext({ traceparent: MOCK_TRACEPARENT }),
      }),
      ...getTaskExecutorHandlers(),
    )

    // call under test
    renderRun()

    await screen.findByText(MOCK_TRACE_ID)
    screen.getByText(TASK_RUN_FIELD_LABELS.traceparent)
    expect(
      screen.queryByRole('link', { name: MOCK_TRACE_ID }),
    ).not.toBeInTheDocument()
  })

  it("shows the run's events, oldest first, while CURATION_TASK_EXECUTORS is on", async () => {
    showTaskExecutorsFeatures()
    server.use(...getTaskRunHandlers(), ...getTaskRunEventHandlers())

    // call under test
    renderRun()

    const timeline = await findTimeline()
    await within(timeline).findByText('Attempt 1 · HTTP 503')
    const rows = within(timeline).getAllByRole('row').slice(1)
    expect(
      rows.map(row => within(row).getAllByRole('cell')[1].textContent),
    ).toEqual(
      createMockTaskRunEvents().map(
        event => TASK_RUN_EVENT_TYPE_LABELS[event.type!],
      ),
    )
    within(rows[2]).getByText('Attempt 2 · HTTP 202')
    within(rows[5]).getByText('registering the batch files')
  })

  it('shows an event type that this client does not know by its name', async () => {
    showTaskExecutorsFeatures()
    server.use(
      ...getTaskRunHandlers(),
      ...getTaskRunEventHandlers({
        events: [
          {
            ...createMockTaskRunEvents()[0],
            type: 'PAUSED' as TaskRunEvent['type'],
          },
        ],
      }),
    )

    // call under test
    renderRun()

    await screen.findByText('PAUSED')
  })

  it("shows why a run's next task could not be created", async () => {
    showTaskExecutorsFeatures()
    const reason = "The next task's dataType would exceed 256 characters."
    server.use(
      ...getTaskRunHandlers(),
      ...getTaskRunEventHandlers({
        events: [
          ...createMockTaskRunEvents(),
          {
            eventId: 9,
            runId: MOCK_TASK_RUN_ID,
            type: TaskRunEventType.NEXT_TASK_FAILED,
            occurredOn: '2026-12-02T00:00:09.000Z',
            message: reason,
          },
        ],
      }),
    )

    // call under test
    renderRun()

    const timeline = await findTimeline()
    await within(timeline).findByText(reason)
    const lastRow = within(within(timeline).getAllByRole('row').at(-1)!)
    lastRow.getByText('Next task failed')
    lastRow.getByText(reason)
  })

  describe('events of a running run', () => {
    const now = Date.parse(createMockTaskRun().modifiedOn!)
    const events = createMockTaskRunEvents().slice(0, 6)

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true, now })
      showTaskExecutorsFeatures()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it.each<[string, Partial<TaskRun>, TaskRunEventType]>([
      [
        'that needs attention',
        {
          state: TaskRunState.NEEDS_ATTENTION,
          message: 'The executor sent no status for 600 seconds.',
        },
        TaskRunEventType.NEEDS_ATTENTION,
      ],
      [
        'that is cancelled',
        { state: TaskRunState.COMPLETED, outcome: TaskRunOutcome.CANCELLED },
        TaskRunEventType.CANCELLED,
      ],
    ])('shows the event of a run %s', async (_, change, type) => {
      const running = createMockTaskRunContext({ state: TaskRunState.RUNNING })
      const changed = createMockTaskRunContext({
        ...change,
        modifiedOn: new Date(now + TASK_RUN_POLL_INTERVAL_MS).toISOString(),
      })
      const changedEvent: TaskRunEvent = {
        eventId: events.length + 1,
        runId: MOCK_TASK_RUN_ID,
        type,
        occurredOn: changed.run!.modifiedOn,
      }
      let hasChanged = false
      server.use(
        http.get(RUN_URL, () =>
          HttpResponse.json(hasChanged ? changed : running),
        ),
        http.post(`${RUN_URL}/event/list`, () =>
          HttpResponse.json({
            page: hasChanged ? [...events, changedEvent] : events,
          }),
        ),
      )
      renderRun()
      const timeline = await findTimeline()
      await within(timeline).findByText(
        TASK_RUN_EVENT_TYPE_LABELS.STATUS_REPORTED,
      )
      hasChanged = true

      // call under test
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))

      expect(
        await within(await findTimeline()).findByText(
          TASK_RUN_EVENT_TYPE_LABELS[type],
        ),
      ).toBeVisible()
    })

    it("refreshes a quiet run's events as rarely as the run", async () => {
      let eventRequests = 0
      server.use(
        ...getTaskRunHandlers({
          runContext: createMockTaskRunContext({ state: TaskRunState.RUNNING }),
        }),
        http.post(`${RUN_URL}/event/list`, () => {
          eventRequests++
          return HttpResponse.json({ page: events })
        }),
      )
      renderRun()
      await findTimeline()
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_IDLE_AFTER_MS))
      const requestsWhileActive = eventRequests

      // call under test
      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_IDLE_POLL_INTERVAL_MS * 2),
      )

      expect(eventRequests - requestsWhileActive).toBeLessThanOrEqual(2)
    })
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

  describe('cancel', () => {
    const needsAttention = createMockTaskRunContext({
      state: TaskRunState.NEEDS_ATTENTION,
    })
    const cancelled = createMockTaskRunContext({
      state: TaskRunState.COMPLETED,
      outcome: TaskRunOutcome.CANCELLED,
    })
    const onCancel = vi.fn()

    function signInAs({ isACTMember }: { isACTMember: boolean }) {
      server.use(
        getCurrentUserACTMemberHandler(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          isACTMember,
        ),
      )
    }

    function renderRunAndGetQueryClient() {
      const router = createMemoryRouter(getTaskRunRoutes(), {
        initialEntries: [
          getTaskRunPath(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
        ],
      })
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      render(<RouterProvider router={router} />, { wrapper: wrapperFn })
      return queryClient
    }

    /** Waits until the feature flags and the user bundle that decide whether to offer cancel are loaded. */
    async function waitForCancelGates(queryClient: QueryClient) {
      const { keyFactory } = MOCK_CONTEXT_VALUE
      await waitFor(() => {
        for (const queryKey of [
          keyFactory.getFeatureFlagQueryKey(),
          keyFactory.getAllUserBundleQueryKey('current'),
        ]) {
          expect(
            queryClient.getQueryCache().find({ queryKey, exact: false })?.state
              .status,
          ).toBe('success')
        }
      })
    }

    async function openCancelDialog() {
      const user = userEvent.setup()
      await user.click(
        await screen.findByRole('button', { name: CANCEL_RUN_LABEL }),
      )
      return { user, dialog: await screen.findByRole('dialog') }
    }

    beforeEach(() => {
      vi.clearAllMocks()
      showTaskExecutorsFeatures()
      signInAs({ isACTMember: true })
      server.use(
        ...getTaskRunHandlers({ runContext: needsAttention, onCancel }),
        // A run's events gain its cancellation once it is cancelled.
        http.post(`${RUN_URL}/event/list`, () =>
          HttpResponse.json({
            page: [
              ...createMockTaskRunEvents().slice(0, 6),
              ...(onCancel.mock.calls.length > 0
                ? [
                    {
                      eventId: 7,
                      runId: MOCK_TASK_RUN_ID,
                      type: TaskRunEventType.CANCELLED,
                    },
                  ]
                : []),
            ],
          }),
        ),
      )
    })

    it('lets ACT cancel a run that needs attention, once confirmed, and shows the cancellation', async () => {
      renderRun()
      const { user, dialog } = await openCancelDialog()
      within(dialog).getByText(CANCEL_RUN_DIALOG_TITLE)

      // call under test
      await user.click(
        within(dialog).getByRole('button', { name: CANCEL_RUN_LABEL }),
      )

      expect(await screen.findByTestId('task-run-outcome')).toHaveTextContent(
        TASK_RUN_OUTCOME_CONFIG.CANCELLED.label,
      )
      expect(onCancel).toHaveBeenCalledWith(
        MOCK_CURATION_TASK_ID,
        MOCK_TASK_RUN_ID,
      )
      expect(screen.getByTestId('task-run-state')).toHaveTextContent(
        TASK_RUN_STATE_CONFIG.COMPLETED.label,
      )
      await within(await findTimeline()).findByText(
        TASK_RUN_EVENT_TYPE_LABELS.CANCELLED,
      )
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(
        screen.queryByRole('button', { name: CANCEL_RUN_LABEL }),
      ).not.toBeInTheDocument()
    })

    it.each(
      Object.values(TaskRunState).filter(
        state => state !== TaskRunState.COMPLETED,
      ),
    )('offers ACT cancel for a %s run', async state => {
      server.use(
        ...getTaskRunHandlers({
          runContext: createMockTaskRunContext({ state }),
        }),
      )

      // call under test
      renderRun()

      await screen.findByRole('button', { name: CANCEL_RUN_LABEL })
    })

    it('shows the run as it now is when it was already completed', async () => {
      let runContext = needsAttention
      server.use(
        http.get(RUN_URL, () => HttpResponse.json(runContext)),
        // Another ACT member cancelled the run first.
        http.post(`${RUN_URL}/cancel`, () => {
          runContext = cancelled
          return HttpResponse.json(
            { reason: 'The run is already COMPLETED.' },
            { status: 409 },
          )
        }),
      )
      renderRun()
      const { user, dialog } = await openCancelDialog()

      // call under test
      await user.click(
        within(dialog).getByRole('button', { name: CANCEL_RUN_LABEL }),
      )

      await waitFor(() =>
        expect(screen.getByTestId('task-run-state')).toHaveTextContent(
          TASK_RUN_STATE_CONFIG.COMPLETED.label,
        ),
      )
      expect(screen.getByTestId('task-run-outcome')).toHaveTextContent(
        TASK_RUN_OUTCOME_CONFIG.CANCELLED.label,
      )
      expect(
        screen.queryByRole('button', { name: CANCEL_RUN_LABEL }),
      ).not.toBeInTheDocument()
    })

    it.each<[string, () => void]>([
      ['to anyone but ACT', () => signInAs({ isACTMember: false })],
      [
        'for a completed run',
        () =>
          server.use(
            ...getTaskRunHandlers({
              runContext: createMockTaskRunContext({
                state: TaskRunState.COMPLETED,
                outcome: TaskRunOutcome.FAILED,
              }),
            }),
          ),
      ],
      [
        'while CURATION_TASK_EXECUTORS is off',
        () => server.use(getCurationTaskExecutorsFlagOverride(false)),
      ],
    ])('offers no cancel %s', async (_, hideCancel) => {
      hideCancel()

      // call under test
      const queryClient = renderRunAndGetQueryClient()

      await screen.findByRole('heading', { name: `Run ${MOCK_TASK_RUN_ID}` })
      await waitForCancelGates(queryClient)
      expect(
        screen.queryByRole('button', { name: CANCEL_RUN_LABEL }),
      ).not.toBeInTheDocument()
    })
  })
})
