import {
  createMockTaskRun,
  createMockTaskRunContext,
  createMockTaskRunEvents,
  createMockTaskRuns,
  MOCK_CURATION_TASK_ID,
  MOCK_TASK_RUN_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskUrl,
  getTaskRunEventHandlers,
  getTaskRunHandlers,
  getTaskRunQueueHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  TaskRun,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
  TaskSubmissionRequestConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  getTaskRunPollInterval,
  TASK_RUN_IDLE_AFTER_MS,
  TASK_RUN_IDLE_POLL_INTERVAL_MS,
  TASK_RUN_POLL_INTERVAL_MS,
  useCancelTaskRun,
  useGetCurationTaskRun,
  useGetCurationTaskRunsInfinite,
  useGetLatestCurationTaskRun,
  useGetTaskRunEventsInfinite,
  useGetTaskRunQueueInfinite,
  useStartCurationTaskRun,
  SubmitToCurationTaskVariables,
  useSubmitToCurationTask,
} from './useTaskRun'

const TASK_URL = getCurationTaskUrl()
const { keyFactory } = MOCK_CONTEXT_VALUE
const runListKey = keyFactory.getCurationTaskRunListKey(MOCK_CURATION_TASK_ID)
const MODIFIED_ON = createMockTaskRun().modifiedOn!

function seedRunList(queryClient: QueryClient) {
  queryClient.setQueryData(runListKey, {
    pages: [{ page: [] }],
    pageParams: [undefined],
  })
}

const submission: SubmitToCurationTaskVariables['taskSubmissionRequest'] = {
  sidecarFileHandleId: '9001',
  attestation: { accepted: true, textVersion: '1' },
}

const rejectionReason =
  "The sidecar's entry at /files/2 does not validate against the schema."

describe('useTaskRun', () => {
  describe('getTaskRunPollInterval', () => {
    const now = Date.parse(MODIFIED_ON)
    const run = (state: TaskRunState, quietForMs = 0): TaskRun =>
      createMockTaskRun({
        state,
        modifiedOn: new Date(now - quietForMs).toISOString(),
      })

    beforeEach(() => {
      vi.useFakeTimers({ now })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it.each<[string, (TaskRun | undefined)[], number | false]>([
      ['no run', [undefined], false],
      ['a completed run', [run(TaskRunState.COMPLETED)], false],
      [
        'a run that needs attention',
        [run(TaskRunState.NEEDS_ATTENTION)],
        false,
      ],
      ['a pending run', [run(TaskRunState.PENDING)], TASK_RUN_POLL_INTERVAL_MS],
      [
        'a running run that just changed',
        [run(TaskRunState.RUNNING, TASK_RUN_IDLE_AFTER_MS - 1)],
        TASK_RUN_POLL_INTERVAL_MS,
      ],
      [
        'a running run that has gone quiet',
        [run(TaskRunState.RUNNING, TASK_RUN_IDLE_AFTER_MS)],
        TASK_RUN_IDLE_POLL_INTERVAL_MS,
      ],
      [
        'a quiet run beside one that just changed',
        [
          run(TaskRunState.RUNNING, TASK_RUN_IDLE_AFTER_MS),
          run(TaskRunState.PENDING),
        ],
        TASK_RUN_POLL_INTERVAL_MS,
      ],
      [
        'a quiet run beside a completed one that just changed',
        [
          run(TaskRunState.RUNNING, TASK_RUN_IDLE_AFTER_MS),
          run(TaskRunState.COMPLETED),
        ],
        TASK_RUN_IDLE_POLL_INTERVAL_MS,
      ],
    ])('polls %s at %s', (_, runs, interval) => {
      // call under test
      expect(getTaskRunPollInterval(runs)).toBe(interval)
    })
  })

  describe('useSubmitToCurationTask', () => {
    it("starts the submission's job and resolves with the run it created", async () => {
      const onSubmit = vi.fn()
      server.use(...getTaskRunHandlers({ onSubmit }))
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      seedRunList(queryClient)
      const task = createMockTaskRunContext().task
      queryClient.setQueryData(
        keyFactory.getCurationTaskIdTaskKey(MOCK_CURATION_TASK_ID),
        task,
      )
      const { result } = renderHook(() => useSubmitToCurationTask(), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate({
        taskId: MOCK_CURATION_TASK_ID,
        taskSubmissionRequest: submission,
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(onSubmit).toHaveBeenCalledWith(MOCK_CURATION_TASK_ID, {
        ...submission,
        concreteType:
          TaskSubmissionRequestConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_TaskSubmissionRequest,
      })
      expect(result.current.data).toEqual(createMockTaskRun())
      expect(
        queryClient.getQueryData(
          keyFactory.getCurationTaskRunKey(
            MOCK_CURATION_TASK_ID,
            MOCK_TASK_RUN_ID,
          ),
        ),
      ).toEqual({ run: createMockTaskRun(), task })
      expect(queryClient.getQueryState(runListKey)?.isInvalidated).toBe(true)
    })

    it.each<[string, () => void]>([
      [
        'the job fails',
        () =>
          server.use(
            ...getTaskRunHandlers({ submissionErrorMessage: rejectionReason }),
          ),
      ],
      [
        'the server refuses to start the job',
        () =>
          server.use(
            http.post(`${TASK_URL}/submission/async/start`, () =>
              HttpResponse.json({ reason: rejectionReason }, { status: 400 }),
            ),
          ),
      ],
    ])('surfaces the reason when %s', async (_, rejectSubmission) => {
      rejectSubmission()
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      seedRunList(queryClient)
      const { result } = renderHook(() => useSubmitToCurationTask(), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate({
        taskId: MOCK_CURATION_TASK_ID,
        taskSubmissionRequest: submission,
      })

      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(result.current.error?.reason).toBe(rejectionReason)
      expect(queryClient.getQueryState(runListKey)?.isInvalidated).toBe(false)
    })
  })

  describe('useStartCurationTaskRun', () => {
    it('starts a MANUAL run of the task', async () => {
      const onStart = vi.fn()
      server.use(...getTaskRunHandlers({ onStart }))
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      seedRunList(queryClient)
      const { result } = renderHook(() => useStartCurationTaskRun(), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate(MOCK_CURATION_TASK_ID)

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(onStart).toHaveBeenCalledWith(MOCK_CURATION_TASK_ID)
      expect(result.current.data).toEqual(
        createMockTaskRun({ trigger: TaskRunTrigger.MANUAL }),
      )
      expect(queryClient.getQueryState(runListKey)?.isInvalidated).toBe(true)
    })
  })

  describe('useGetCurationTaskRun', () => {
    beforeEach(() => {
      vi.useFakeTimers({
        shouldAdvanceTime: true,
        now: Date.parse(MODIFIED_ON),
      })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('gets the run and its task', async () => {
      const onGet = vi.fn()
      server.use(...getTaskRunHandlers({ onGet }))
      const { result } = renderHook(
        () => useGetCurationTaskRun(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
        { wrapper: createWrapper() },
      )

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data).toEqual(createMockTaskRunContext())
      expect(onGet).toHaveBeenCalledWith(
        MOCK_CURATION_TASK_ID,
        MOCK_TASK_RUN_ID,
      )
    })

    const pollsInState: Record<TaskRunState, boolean> = {
      PENDING: true,
      RUNNING: true,
      COMPLETED: false,
      NEEDS_ATTENTION: false,
    }

    it.each(Object.values(TaskRunState))(
      'polls a %s run only while it is PENDING or RUNNING',
      async state => {
        let requestCount = 0
        server.use(
          http.get(`${TASK_URL}/run/:runId`, () => {
            requestCount++
            return HttpResponse.json(
              createMockTaskRunContext({
                state,
                outcome:
                  state === TaskRunState.COMPLETED
                    ? TaskRunOutcome.SUCCEEDED
                    : undefined,
              }),
            )
          }),
        )
        const { result } = renderHook(
          () => useGetCurationTaskRun(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
          { wrapper: createWrapper() },
        )
        await waitFor(() => expect(result.current.isSuccess).toBe(true))

        await act(() =>
          vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 3),
        )

        await waitFor(() => expect(requestCount > 1).toBe(pollsInState[state]))
      },
    )

    it('stops polling once the run completes', async () => {
      let state: TaskRunState = TaskRunState.RUNNING
      let requestCount = 0
      server.use(
        http.get(`${TASK_URL}/run/:runId`, () => {
          requestCount++
          return HttpResponse.json(createMockTaskRunContext({ state }))
        }),
      )
      const { result } = renderHook(
        () => useGetCurationTaskRun(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
        { wrapper: createWrapper() },
      )
      await waitFor(() =>
        expect(result.current.data?.run?.state).toBe(TaskRunState.RUNNING),
      )

      state = TaskRunState.COMPLETED
      await act(() => vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS))
      await waitFor(() =>
        expect(result.current.data?.run?.state).toBe(TaskRunState.COMPLETED),
      )
      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 3),
      )

      expect(requestCount).toBe(2)
    })

    it('polls a run whose executor has gone quiet every TASK_RUN_IDLE_POLL_INTERVAL_MS', async () => {
      vi.setSystemTime(Date.parse(MODIFIED_ON) + TASK_RUN_IDLE_AFTER_MS)
      let requestCount = 0
      server.use(
        http.get(`${TASK_URL}/run/:runId`, () => {
          requestCount++
          return HttpResponse.json(
            createMockTaskRunContext({ state: TaskRunState.RUNNING }),
          )
        }),
      )
      const { result } = renderHook(
        () => useGetCurationTaskRun(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_POLL_INTERVAL_MS * 3),
      )
      expect(requestCount).toBe(1)

      await act(() =>
        vi.advanceTimersByTimeAsync(TASK_RUN_IDLE_POLL_INTERVAL_MS),
      )

      await waitFor(() => expect(requestCount).toBe(2))
    })
  })

  describe('useGetCurationTaskRunsInfinite', () => {
    it('pages through the runs newest first', async () => {
      const runs = [3, 2, 1].map(runId => createMockTaskRun({ runId }))
      server.use(...getTaskRunHandlers({ runs, pageSize: 2 }))
      const { result } = renderHook(
        () => useGetCurationTaskRunsInfinite(MOCK_CURATION_TASK_ID),
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data?.pages[0].page).toEqual(runs.slice(0, 2))
      expect(result.current.hasNextPage).toBe(true)

      // call under test
      await act(() => result.current.fetchNextPage())

      await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
      expect(result.current.data?.pages[1].page).toEqual(runs.slice(2))
      expect(result.current.hasNextPage).toBe(false)
    })
  })

  describe('useGetLatestCurationTaskRun', () => {
    it.each<[string, TaskRun[], TaskRun | null]>([
      ['its newest run', createMockTaskRuns(), createMockTaskRuns()[0]],
      ['null for a task with no run', [], null],
    ])('gets %s, asking for one run', async (_, runs, latestRun) => {
      const requests: unknown[] = []
      server.use(
        http.post(`${TASK_URL}/run/list`, async ({ request }) => {
          requests.push(await request.json())
          return HttpResponse.json({ page: runs.slice(0, 1) })
        }),
      )
      const { result } = renderHook(
        () => useGetLatestCurationTaskRun(MOCK_CURATION_TASK_ID),
        { wrapper: createWrapper() },
      )

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data).toEqual(latestRun)
      expect(requests).toEqual([{ limit: 1 }])
    })

    it('is refreshed by a submission', async () => {
      server.use(...getTaskRunHandlers())
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      const latestRunKey = keyFactory.getCurationTaskLatestRunKey(
        MOCK_CURATION_TASK_ID,
      )
      queryClient.setQueryData(latestRunKey, null)
      const { result } = renderHook(() => useSubmitToCurationTask(), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate({
        taskId: MOCK_CURATION_TASK_ID,
        taskSubmissionRequest: submission,
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(queryClient.getQueryState(latestRunKey)?.isInvalidated).toBe(true)
    })
  })

  describe('useGetTaskRunQueueInfinite', () => {
    // Two tasks' runs, two in each of two states, newest first
    const runs = [
      createMockTaskRun({ runId: 4, taskId: 1 }),
      createMockTaskRun({
        runId: 3,
        taskId: 2,
        state: TaskRunState.NEEDS_ATTENTION,
      }),
      createMockTaskRun({ runId: 2, taskId: 2 }),
      createMockTaskRun({
        runId: 1,
        taskId: 1,
        state: TaskRunState.NEEDS_ATTENTION,
      }),
    ]

    it.each<[string, TaskRunState | undefined, TaskRun[]]>([
      [
        'the runs in the state',
        TaskRunState.NEEDS_ATTENTION,
        [runs[1], runs[3]],
      ],
      ['every run when no state is given', undefined, runs],
    ])('lists %s', async (_, state, expectedRuns) => {
      const onListQueue = vi.fn()
      server.use(...getTaskRunQueueHandlers({ runs, onListQueue }))
      const { result } = renderHook(() => useGetTaskRunQueueInfinite(state), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data?.pages[0].page).toEqual(expectedRuns)
      expect(onListQueue).toHaveBeenCalledWith(state ? { state } : {})
    })

    it('pages through the runs in the state', async () => {
      server.use(...getTaskRunQueueHandlers({ runs, pageSize: 1 }))
      const { result } = renderHook(
        () => useGetTaskRunQueueInfinite(TaskRunState.NEEDS_ATTENTION),
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data?.pages[0].page).toEqual([runs[1]])

      // call under test
      await act(() => result.current.fetchNextPage())

      await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
      expect(result.current.data?.pages[1].page).toEqual([runs[3]])
      expect(result.current.hasNextPage).toBe(false)
    })
  })

  describe('useGetTaskRunEventsInfinite', () => {
    it("pages through the run's events oldest first", async () => {
      const events = createMockTaskRunEvents()
      server.use(...getTaskRunEventHandlers({ events, pageSize: 5 }))
      const { result } = renderHook(
        () =>
          useGetTaskRunEventsInfinite(MOCK_CURATION_TASK_ID, MOCK_TASK_RUN_ID),
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data?.pages[0].page).toEqual(events.slice(0, 5))

      // call under test
      await act(() => result.current.fetchNextPage())

      await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
      expect(result.current.data?.pages[1].page).toEqual(events.slice(5))
      expect(result.current.hasNextPage).toBe(false)
    })
  })

  describe('useCancelTaskRun', () => {
    const runKey = keyFactory.getCurationTaskRunKey(
      MOCK_CURATION_TASK_ID,
      MOCK_TASK_RUN_ID,
    )
    const eventListKey = keyFactory.getCurationTaskRunEventListKey(
      MOCK_CURATION_TASK_ID,
      MOCK_TASK_RUN_ID,
    )
    const queueKey = keyFactory.getTaskRunQueueKey(TaskRunState.NEEDS_ATTENTION)
    function seedRunLists(queryClient: QueryClient) {
      seedRunList(queryClient)
      for (const key of [eventListKey, queueKey]) {
        queryClient.setQueryData(key, {
          pages: [{ page: [] }],
          pageParams: [undefined],
        })
      }
    }
    const cancelledRun = createMockTaskRun({
      state: TaskRunState.COMPLETED,
      outcome: TaskRunOutcome.CANCELLED,
    })

    it('cancels the run, caches it and refreshes the lists that show it', async () => {
      const onCancel = vi.fn()
      const onSuccess = vi.fn()
      server.use(...getTaskRunHandlers({ onCancel }))
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      const runContext = createMockTaskRunContext({
        state: TaskRunState.NEEDS_ATTENTION,
      })
      queryClient.setQueryData(runKey, runContext)
      seedRunLists(queryClient)
      const { result } = renderHook(() => useCancelTaskRun({ onSuccess }), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate({
        taskId: MOCK_CURATION_TASK_ID,
        runId: MOCK_TASK_RUN_ID,
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(onCancel).toHaveBeenCalledWith(
        MOCK_CURATION_TASK_ID,
        MOCK_TASK_RUN_ID,
      )
      expect(result.current.data).toEqual(cancelledRun)
      expect(queryClient.getQueryData(runKey)).toEqual({
        ...runContext,
        run: cancelledRun,
      })
      for (const key of [runListKey, eventListKey, queueKey]) {
        expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
      }
      expect(onSuccess).toHaveBeenCalledWith(
        cancelledRun,
        { taskId: MOCK_CURATION_TASK_ID, runId: MOCK_TASK_RUN_ID },
        undefined,
        expect.anything(),
      )
    })

    it('surfaces the server reason when the run is already completed, and refreshes the lists that show it', async () => {
      const reason = 'The run is already COMPLETED.'
      server.use(
        http.post(`${TASK_URL}/run/:runId/cancel`, () =>
          HttpResponse.json({ reason }, { status: 409 }),
        ),
      )
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      const runContext = createMockTaskRunContext({
        state: TaskRunState.NEEDS_ATTENTION,
      })
      queryClient.setQueryData(runKey, runContext)
      seedRunLists(queryClient)
      const { result } = renderHook(() => useCancelTaskRun(), {
        wrapper: wrapperFn,
      })

      // call under test
      result.current.mutate({
        taskId: MOCK_CURATION_TASK_ID,
        runId: MOCK_TASK_RUN_ID,
      })

      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(result.current.error?.reason).toBe(reason)
      expect(queryClient.getQueryData(runKey)).toEqual(runContext)
      for (const key of [runKey, runListKey, eventListKey, queueKey]) {
        expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
      }
    })
  })
})
