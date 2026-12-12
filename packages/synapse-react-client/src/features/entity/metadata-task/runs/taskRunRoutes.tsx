import { ErrorBanner } from '@/components/error/ErrorBanner'
import { RouteObject, useNavigate, useParams } from 'react-router'
import { INVALID_TASK_ID_MESSAGE } from '../utils/constants'
import TaskRunDetail from './TaskRunDetail'
import TaskRunList from './TaskRunList'
import {
  SUBMIT_TO_TASK_ROUTE,
  TASK_RUN_ROUTE,
  TASK_RUNS_ROUTE,
} from './taskRunPaths'
import UploadTaskSubmitPage from './UploadTaskSubmitPage'

function parseId(id: string | undefined) {
  const parsed = Number(id)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

function TaskRunListRoute() {
  const params = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const taskId = parseId(params.taskId)
  if (taskId == null) {
    return <ErrorBanner error={INVALID_TASK_ID_MESSAGE} />
  }
  return <TaskRunList taskId={taskId} onExit={() => void navigate('/')} />
}

function UploadTaskSubmitRoute() {
  const params = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const taskId = parseId(params.taskId)
  if (taskId == null) {
    return <ErrorBanner error={INVALID_TASK_ID_MESSAGE} />
  }
  return (
    <UploadTaskSubmitPage taskId={taskId} onExit={() => void navigate('/')} />
  )
}

function TaskRunDetailRoute() {
  const params = useParams<{ taskId: string; runId: string }>()
  const taskId = parseId(params.taskId)
  const runId = parseId(params.runId)
  if (taskId == null || runId == null) {
    return <ErrorBanner error="Invalid task or run ID" />
  }
  return <TaskRunDetail key={runId} taskId={taskId} runId={runId} />
}

/**
 * A task's run list, each run's detail, and the page that submits a batch to an Upload Task, for a
 * host whose task list is at its root.
 */
export function getTaskRunRoutes(): RouteObject[] {
  return [
    { path: TASK_RUNS_ROUTE, element: <TaskRunListRoute /> },
    { path: TASK_RUN_ROUTE, element: <TaskRunDetailRoute /> },
    { path: SUBMIT_TO_TASK_ROUTE, element: <UploadTaskSubmitRoute /> },
  ]
}
