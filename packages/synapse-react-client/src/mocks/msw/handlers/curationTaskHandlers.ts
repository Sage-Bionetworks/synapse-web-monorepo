import {
  createMockNextTaskExecutorRegistration,
  createMockTaskBundle,
  createMockTaskExecutorRegistration,
  createMockTaskRunContext,
} from '@/mocks/curation/mockCurationTask'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  CurationTask,
  TaskBundle,
  TaskExecutorRegistration,
  TaskRun,
  TaskRunContext,
  TaskRunTrigger,
  TaskStatus,
  TaskSubmissionRequest,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'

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
 * Handlers for a task's runs. A submission returns `runContext.run`, a started run returns it with
 * the trigger MANUAL, GET returns `runContext`, and the list pages through `runs`, `pageSize` at a
 * time. Pass spies to assert on what was sent.
 */
export function getTaskRunHandlers({
  runContext = createMockTaskRunContext(),
  runs = [runContext.run!],
  pageSize = 10,
  onSubmit,
  onStart,
  onGet,
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
}: {
  runContext?: TaskRunContext
  runs?: TaskRun[]
  pageSize?: number
  onSubmit?: (taskId: number, request: TaskSubmissionRequest) => void
  onStart?: (taskId: number) => void
  onGet?: (taskId: number, runId: number) => void
  backendOrigin?: string
} = {}) {
  const taskUrl = getCurationTaskUrl(backendOrigin)
  return [
    http.post(`${taskUrl}/submission`, async ({ request, params }) => {
      const submission = (await request.json()) as TaskSubmissionRequest
      onSubmit?.(Number(params.taskId), submission)
      return HttpResponse.json(runContext.run, { status: 201 })
    }),
    http.post(`${taskUrl}/run`, ({ params }) => {
      onStart?.(Number(params.taskId))
      return HttpResponse.json(
        { ...runContext.run, trigger: TaskRunTrigger.MANUAL },
        { status: 201 },
      )
    }),
    http.get(`${taskUrl}/run/:runId`, ({ params }) => {
      onGet?.(Number(params.taskId), Number(params.runId))
      return HttpResponse.json(runContext)
    }),
    http.post(`${taskUrl}/run/list`, async ({ request }) => {
      const { nextPageToken } = (await request.json()) as {
        nextPageToken?: string
      }
      return HttpResponse.json(getMockPage(runs, pageSize, nextPageToken))
    }),
  ]
}
