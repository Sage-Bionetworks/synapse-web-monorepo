import {
  createMockNextTaskExecutorRegistration,
  createMockOAuthClientTokenExchangePolicy,
  createMockTaskBundle,
  createMockTaskExecutorRegistration,
  createMockTaskRunContext,
  createMockTaskRunEvents,
  createMockTaskRuns,
} from '@/mocks/curation/mockCurationTask'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  CurationTask,
  ListTaskRunEventRequest,
  ListTaskRunRequest,
  OAuthClientTokenExchangePolicy,
  TaskBundle,
  TaskExecutorRegistration,
  TaskRun,
  TaskRunContext,
  TaskRunEvent,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
  TaskStatus,
  TaskSubmissionRequest,
  TaskSubmissionRequestConcreteTypeEnum,
  TaskSubmissionResponse,
  TaskSubmissionResponseConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import {
  AsyncJobFailure,
  dispatchEntry,
  generateAsyncJobHandlers,
} from './asyncJobHandlers'

/** The templated URL of a curation task, with its ID as the path parameter `taskId`. */
export function getCurationTaskUrl(
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
) {
  return `${backendOrigin}/repo/v1/curation/task/:taskId`
}

/**
 * Handlers for the curation task endpoints. Reads return `bundle`; writes succeed and echo the
 * request body. Pass spies to assert on what was sent.
 */
export function getCurationTaskHandlers({
  bundle = createMockTaskBundle(),
  onCreate,
  onUpdate,
  onUpdateStatus,
  onDelete,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  bundle?: TaskBundle
  onCreate?: (task: CurationTask) => void
  onUpdate?: (task: CurationTask) => void
  onUpdateStatus?: (status: TaskStatus) => void
  onDelete?: (taskId: number) => void
  backendOrigin?: string
} = {}) {
  const taskUrl = getCurationTaskUrl(backendOrigin)
  return [
    http.get(taskUrl, () => HttpResponse.json(bundle.task)),
    http.get(`${taskUrl}/status`, () => HttpResponse.json(bundle.status)),
    http.post(`${backendOrigin}/repo/v1/curation/task`, async ({ request }) => {
      const task = (await request.json()) as CurationTask
      onCreate?.(task)
      return HttpResponse.json(
        { ...task, taskId: bundle.task!.taskId },
        { status: 201 },
      )
    }),
    http.put(taskUrl, async ({ request }) => {
      const task = (await request.json()) as CurationTask
      onUpdate?.(task)
      return HttpResponse.json(task)
    }),
    http.put(`${taskUrl}/status`, async ({ request }) => {
      const status = (await request.json()) as TaskStatus
      onUpdateStatus?.(status)
      return HttpResponse.json(status)
    }),
    http.delete(taskUrl, ({ params }) => {
      onDelete?.(Number(params.taskId))
      return new HttpResponse(null, { status: 200 })
    }),
  ]
}

/** The page of `items` that starts at `nextPageToken`, an offset, with the token of the page after it. */
function getMockPage<T>(items: T[], pageSize: number, nextPageToken?: string) {
  const offset = Number(nextPageToken ?? 0)
  const end = offset + pageSize
  return {
    page: items.slice(offset, end),
    nextPageToken: end < items.length ? String(end) : undefined,
  }
}

/**
 * Handlers for the executor registry. The list pages through `executors`, `pageSize` at a time. GET
 * returns the registration in `executors` with the requested ID, or a 404 when there is none; writes
 * succeed and echo the request body. Pass spies to assert on what was sent.
 */
export function getTaskExecutorHandlers({
  executors = [
    createMockTaskExecutorRegistration(),
    createMockNextTaskExecutorRegistration(),
  ],
  pageSize = 10,
  onCreate,
  onUpdate,
  onDelete,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  executors?: TaskExecutorRegistration[]
  pageSize?: number
  onCreate?: (executor: TaskExecutorRegistration) => void
  onUpdate?: (executor: TaskExecutorRegistration, executorId: string) => void
  onDelete?: (executorId: string) => void
  backendOrigin?: string
} = {}) {
  const executorUrl = `${backendOrigin}/repo/v1/curation/executor/:executorId`
  return [
    http.post(
      `${backendOrigin}/repo/v1/curation/executor/list`,
      async ({ request }) => {
        const { nextPageToken } = (await request.json()) as {
          nextPageToken?: string
        }
        return HttpResponse.json(
          getMockPage(executors, pageSize, nextPageToken),
        )
      },
    ),
    http.get(executorUrl, ({ params }) => {
      const executor = executors.find(
        ({ executorId }) => executorId === params.executorId,
      )
      if (executor) {
        return HttpResponse.json(executor)
      }
      return HttpResponse.json(
        {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `The executor '${params.executorId as string}' does not exist.`,
        },
        { status: 404 },
      )
    }),
    http.post(
      `${backendOrigin}/repo/v1/curation/executor`,
      async ({ request }) => {
        const executor = (await request.json()) as TaskExecutorRegistration
        onCreate?.(executor)
        return HttpResponse.json(executor, { status: 201 })
      },
    ),
    http.put(executorUrl, async ({ request, params }) => {
      const executor = (await request.json()) as TaskExecutorRegistration
      onUpdate?.(executor, params.executorId as string)
      return HttpResponse.json(executor)
    }),
    http.delete(executorUrl, ({ params }) => {
      onDelete?.(params.executorId as string)
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}

/**
 * Handlers for a task's runs. A submission's job completes with `runContext.run`, or fails with
 * `submissionErrorMessage` when it is set; a started run returns `runContext.run` with the trigger
 * MANUAL, GET returns `runContext`, and the list pages through `runs`, `pageSize` at a time.
 * Cancelling completes the run with the outcome CANCELLED, as every later GET returns it. Pass spies
 * to assert on what was sent.
 */
export function getTaskRunHandlers({
  runContext = createMockTaskRunContext(),
  runs = [runContext.run!],
  pageSize = 10,
  submissionErrorMessage,
  onSubmit,
  onStart,
  onGet,
  onCancel,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  runContext?: TaskRunContext
  runs?: TaskRun[]
  pageSize?: number
  submissionErrorMessage?: string
  onSubmit?: (taskId: number, request: TaskSubmissionRequest) => void
  onStart?: (taskId: number) => void
  onGet?: (taskId: number, runId: number) => void
  onCancel?: (taskId: number, runId: number) => void
  backendOrigin?: string
} = {}) {
  const taskUrl = getCurationTaskUrl(backendOrigin)
  let currentRunContext = runContext
  return [
    // Records the submission, then falls through to its job's handlers.
    http.post(
      `${taskUrl}/submission/async/start`,
      async ({ request, params }) => {
        onSubmit?.(
          Number(params.taskId),
          (await request.clone().json()) as TaskSubmissionRequest,
        )
      },
    ),
    ...generateAsyncJobHandlers(
      dispatchEntry(
        TaskSubmissionRequestConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_TaskSubmissionRequest,
        () =>
          submissionErrorMessage
            ? new AsyncJobFailure(400, {
                concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
                reason: submissionErrorMessage,
              })
            : ({
                concreteType:
                  TaskSubmissionResponseConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_TaskSubmissionResponse,
                run: runContext.run,
              } satisfies TaskSubmissionResponse),
      ),
      {
        asyncTypeServicePaths: {
          requestPath: '/repo/v1/curation/task/:taskId/submission/async/start',
          responsePath: token =>
            `/repo/v1/curation/task/:taskId/submission/async/get/${token}`,
        },
        backendOrigin,
      },
    ),
    http.post(`${taskUrl}/run`, ({ params }) => {
      onStart?.(Number(params.taskId))
      return HttpResponse.json(
        { ...runContext.run, trigger: TaskRunTrigger.MANUAL },
        { status: 201 },
      )
    }),
    http.get(`${taskUrl}/run/:runId`, ({ params }) => {
      onGet?.(Number(params.taskId), Number(params.runId))
      return HttpResponse.json(currentRunContext)
    }),
    http.post(`${taskUrl}/run/list`, async ({ request }) => {
      const { nextPageToken } = (await request.json()) as {
        nextPageToken?: string
      }
      return HttpResponse.json(getMockPage(runs, pageSize, nextPageToken))
    }),
    http.post(`${taskUrl}/run/:runId/cancel`, ({ params }) => {
      onCancel?.(Number(params.taskId), Number(params.runId))
      currentRunContext = {
        ...runContext,
        run: {
          ...runContext.run,
          state: TaskRunState.COMPLETED,
          outcome: TaskRunOutcome.CANCELLED,
        },
      }
      return HttpResponse.json(currentRunContext.run)
    }),
  ]
}

/** Handlers for ACT's list of every task's runs, which pages through those of `runs` in the requested state. */
export function getTaskRunQueueHandlers({
  runs = createMockTaskRuns(),
  pageSize = 10,
  onListQueue,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  runs?: TaskRun[]
  pageSize?: number
  onListQueue?: (request: ListTaskRunRequest) => void
  backendOrigin?: string
} = {}) {
  return [
    http.post(
      `${backendOrigin}/repo/v1/curation/run/list`,
      async ({ request }) => {
        const listRequest = (await request.json()) as ListTaskRunRequest
        onListQueue?.(listRequest)
        const { state, nextPageToken } = listRequest
        return HttpResponse.json(
          getMockPage(
            runs.filter(run => state == null || run.state === state),
            pageSize,
            nextPageToken,
          ),
        )
      },
    ),
  ]
}

/** Handlers for a run's event list, which pages through `events`, `pageSize` at a time. */
export function getTaskRunEventHandlers({
  events = createMockTaskRunEvents(),
  pageSize = 10,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  events?: TaskRunEvent[]
  pageSize?: number
  backendOrigin?: string
} = {}) {
  return [
    http.post(
      `${getCurationTaskUrl(backendOrigin)}/run/:runId/event/list`,
      async ({ request }) => {
        const { nextPageToken } =
          (await request.json()) as ListTaskRunEventRequest
        return HttpResponse.json(getMockPage(events, pageSize, nextPageToken))
      },
    ),
  ]
}

/** The etag the mock server gives an exchange policy that it saves. */
export const MOCK_SAVED_EXCHANGE_POLICY_ETAG = 'saved-exchange-policy-etag'

/**
 * Handlers for OAuth clients' token exchange policies. GET returns the policy in `policies` for the
 * requested client, or a 404 when it has none; PUT succeeds and returns the request body with the
 * etag {@link MOCK_SAVED_EXCHANGE_POLICY_ETAG}, and DELETE succeeds. Pass spies to assert on what was
 * sent.
 */
export function getOAuthClientExchangePolicyHandlers({
  policies = [createMockOAuthClientTokenExchangePolicy()],
  onUpdate,
  onDelete,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  policies?: OAuthClientTokenExchangePolicy[]
  onUpdate?: (policy: OAuthClientTokenExchangePolicy, clientId: string) => void
  onDelete?: (clientId: string) => void
  backendOrigin?: string
} = {}) {
  const policyUrl = `${backendOrigin}/auth/v1/oauth2/client/:id/exchangePolicy`
  return [
    http.get(policyUrl, ({ params }) => {
      const policy = policies.find(({ clientId }) => clientId === params.id)
      if (policy) {
        return HttpResponse.json(policy)
      }
      return HttpResponse.json(
        {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `The OAuth client '${params.id as string}' has no exchange policy.`,
        },
        { status: 404 },
      )
    }),
    http.put(policyUrl, async ({ request, params }) => {
      const policy = (await request.json()) as OAuthClientTokenExchangePolicy
      onUpdate?.(policy, params.id as string)
      return HttpResponse.json({
        ...policy,
        etag: MOCK_SAVED_EXCHANGE_POLICY_ETAG,
      })
    }),
    http.delete(policyUrl, ({ params }) => {
      onDelete?.(params.id as string)
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
