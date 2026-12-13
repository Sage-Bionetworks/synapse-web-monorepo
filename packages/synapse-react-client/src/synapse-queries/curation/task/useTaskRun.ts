import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  CurationTask,
  ListTaskRunEventResponse,
  ListTaskRunResponse,
  SynapseClientError,
  TaskRun,
  TaskRunContext,
  TaskRunState,
  TaskSubmissionRequest,
  TaskSubmissionRequestConcreteTypeEnum,
  TaskSubmissionResponse,
  waitForAsyncResult,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

// The invocation worker runs about every 2 seconds, so a slower poll can miss a short run's RUNNING state.
export const TASK_RUN_POLL_INTERVAL_MS = 2000
// An executor that stops reporting may have died, and the server keeps its run active, so such a run
// is polled rarely.
export const TASK_RUN_IDLE_AFTER_MS = 60_000
export const TASK_RUN_IDLE_POLL_INTERVAL_MS = 30_000

const ACTIVE_TASK_RUN_STATES: ReadonlySet<TaskRunState> = new Set([
  TaskRunState.PENDING,
  TaskRunState.RUNNING,
])

/** Whether a run is still PENDING or RUNNING, so its state can still change on its own. */
export function isTaskRunActive(run: TaskRun | undefined) {
  return run?.state != null && ACTIVE_TASK_RUN_STATES.has(run.state)
}

/**
 * How often to poll for changes to `runs`: every {@link TASK_RUN_POLL_INTERVAL_MS} while one is
 * active and changed within {@link TASK_RUN_IDLE_AFTER_MS}, every
 * {@link TASK_RUN_IDLE_POLL_INTERVAL_MS} while the active ones have gone quiet, and not at all once
 * none is active.
 */
export function getTaskRunPollInterval(
  runs: readonly (TaskRun | undefined)[],
): number | false {
  const activeRuns = runs.filter(isTaskRunActive)
  if (activeRuns.length === 0) {
    return false
  }
  // ponytail: compares the server's modifiedOn with the browser's clock, so a browser clock more than
  // TASK_RUN_IDLE_AFTER_MS fast polls slowly from the start; track when modifiedOn last changed if that matters.
  const lastModified = Math.max(
    ...activeRuns.map(run => Date.parse(run!.modifiedOn ?? '')),
  )
  return Date.now() - lastModified < TASK_RUN_IDLE_AFTER_MS
    ? TASK_RUN_POLL_INTERVAL_MS
    : TASK_RUN_IDLE_POLL_INTERVAL_MS
}

export type SubmitToCurationTaskVariables = {
  taskId: number
  taskSubmissionRequest: Omit<TaskSubmissionRequest, 'concreteType'>
}

/**
 * Submits a contributor's sidecar to an Upload Task, as an asynchronous job that validates every
 * entry of the sidecar. A valid submission creates a run with the trigger SUBMISSION, which is cached
 * as the run's {@link useGetCurationTaskRun} data; the job fails for an invalid one, naming its first
 * invalid entry, and creates no run.
 */
export function useSubmitToCurationTask(
  options?: Partial<
    UseMutationOptions<
      TaskRun,
      SynapseClientError,
      SubmitToCurationTaskVariables
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: async ({ taskId, taskSubmissionRequest }) => {
      const asyncJobId =
        await synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdSubmissionAsyncStart(
          {
            taskId,
            taskSubmissionRequest: {
              ...taskSubmissionRequest,
              concreteType:
                TaskSubmissionRequestConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_TaskSubmissionRequest,
            },
          },
        )
      const asyncJobResponse = await waitForAsyncResult(() =>
        synapseClient.asynchronousJobServicesClient.getRepoV1AsynchronousJobJobId(
          { jobId: asyncJobId.token! },
        ),
      )
      return (asyncJobResponse.responseBody as TaskSubmissionResponse).run!
    },
    onSuccess: async (data, variables, ...rest) => {
      queryClient.setQueryData<TaskRunContext>(
        keyFactory.getCurationTaskRunKey(variables.taskId, data.runId!),
        {
          run: data,
          task: queryClient.getQueryData<CurationTask>(
            keyFactory.getCurationTaskIdTaskKey(variables.taskId),
          ),
        },
      )
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getCurationTaskRunListKey(variables.taskId),
      })
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}

/** Starts a MANUAL run of an External Execution task, as its run-as user. */
export function useStartCurationTaskRun(
  options?: Partial<UseMutationOptions<TaskRun, SynapseClientError, number>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: taskId =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdRun({
        taskId,
      }),
    onSuccess: async (data, taskId, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getCurationTaskRunListKey(taskId),
      })
      await options?.onSuccess?.(data, taskId, ...rest)
    },
  })
}

/**
 * Gets a run and its task. Polls at {@link getTaskRunPollInterval} while the run is PENDING or
 * RUNNING, unless the caller supplies its own `refetchInterval`.
 */
export function useGetCurationTaskRun<TData = TaskRunContext>(
  taskId: number,
  runId: number,
  options?: Partial<UseQueryOptions<TaskRunContext, SynapseClientError, TData>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    refetchInterval: query => getTaskRunPollInterval([query.state.data?.run]),
    ...options,
    queryKey: keyFactory.getCurationTaskRunKey(taskId, runId),
    queryFn: () =>
      synapseClient.curationTaskServicesClient.getRepoV1CurationTaskTaskIdRunRunId(
        { taskId, runId },
      ),
  })
}

/** Lists a task's runs, newest first, one page at a time. Requires READ on the task's project. */
export function useGetCurationTaskRunsInfinite<
  TData = InfiniteData<ListTaskRunResponse>,
>(
  taskId: number,
  options?: Partial<
    UseInfiniteQueryOptions<
      ListTaskRunResponse,
      SynapseClientError,
      TData,
      QueryKey,
      ListTaskRunResponse['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    ListTaskRunResponse,
    SynapseClientError,
    TData,
    QueryKey,
    ListTaskRunResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getCurationTaskRunListKey(taskId),
    queryFn: context =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdRunList(
        { taskId, listTaskRunRequest: { nextPageToken: context.pageParam } },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/**
 * Gets a task's latest run, or null when it has none. Polls at {@link getTaskRunPollInterval} while
 * the run is PENDING or RUNNING. Requires READ on the task's project.
 */
export function useGetLatestCurationTaskRun<TData = TaskRun | null>(
  taskId: number,
  options?: Partial<UseQueryOptions<TaskRun | null, SynapseClientError, TData>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    refetchInterval: query =>
      getTaskRunPollInterval([query.state.data ?? undefined]),
    ...options,
    queryKey: keyFactory.getCurationTaskLatestRunKey(taskId),
    queryFn: async () => {
      const { page } =
        await synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdRunList(
          { taskId, listTaskRunRequest: { limit: 1 } },
        )
      return page?.[0] ?? null
    },
  })
}

/**
 * Lists every task's runs in `state`, or in every state when it is undefined, newest first, one page
 * at a time. Only the Access and Compliance Team may list them.
 */
export function useGetTaskRunQueueInfinite<
  TData = InfiniteData<ListTaskRunResponse>,
>(
  state: TaskRunState | undefined,
  options?: Partial<
    UseInfiniteQueryOptions<
      ListTaskRunResponse,
      SynapseClientError,
      TData,
      QueryKey,
      ListTaskRunResponse['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    ListTaskRunResponse,
    SynapseClientError,
    TData,
    QueryKey,
    ListTaskRunResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getTaskRunQueueKey(state),
    queryFn: context =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationRunList({
        listTaskRunRequest: { state, nextPageToken: context.pageParam },
      }),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/**
 * Lists a run's events, oldest first, one page at a time. Requires READ on the task's project, or
 * membership in the Access and Compliance Team.
 */
export function useGetTaskRunEventsInfinite<
  TData = InfiniteData<ListTaskRunEventResponse>,
>(
  taskId: number,
  runId: number,
  options?: Partial<
    UseInfiniteQueryOptions<
      ListTaskRunEventResponse,
      SynapseClientError,
      TData,
      QueryKey,
      ListTaskRunEventResponse['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    ListTaskRunEventResponse,
    SynapseClientError,
    TData,
    QueryKey,
    ListTaskRunEventResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getCurationTaskRunEventListKey(taskId, runId),
    queryFn: context =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdRunRunIdEventList(
        {
          taskId,
          runId,
          listTaskRunEventRequest: { nextPageToken: context.pageParam },
        },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

export type CancelTaskRunVariables = {
  taskId: number
  runId: number
}

/**
 * Cancels a run that isn't COMPLETED: Synapse completes it with the outcome CANCELLED and revokes its
 * tokens. The cancelled run is cached as the run's {@link useGetCurationTaskRun} data. A refused
 * cancel refreshes the run's lists too, since Synapse refuses only a run that is already COMPLETED,
 * so the cached run is out of date. Only the Access and Compliance Team may cancel a run.
 */
export function useCancelTaskRun(
  options?: Partial<
    UseMutationOptions<TaskRun, SynapseClientError, CancelTaskRunVariables>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const refreshRuns = (taskId: number) =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: keyFactory.getCurationTaskIdKey(taskId),
      }),
      queryClient.invalidateQueries({
        queryKey: keyFactory.getTaskRunQueueKey(),
      }),
    ])
  return useMutation({
    ...options,
    mutationFn: variables =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationTaskTaskIdRunRunIdCancel(
        variables,
      ),
    onSuccess: async (data, variables, ...rest) => {
      queryClient.setQueryData<TaskRunContext>(
        keyFactory.getCurationTaskRunKey(variables.taskId, variables.runId),
        runContext => runContext && { ...runContext, run: data },
      )
      await refreshRuns(variables.taskId)
      await options?.onSuccess?.(data, variables, ...rest)
    },
    onError: async (error, variables, ...rest) => {
      await refreshRuns(variables.taskId)
      await options?.onError?.(error, variables, ...rest)
    },
  })
}
