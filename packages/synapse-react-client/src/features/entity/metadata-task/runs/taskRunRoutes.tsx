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

type ExitProps = {
  /** Where the page's "Back to All Tasks" goes. */
  exitPath: string
}

function TaskRunListRoute(props: ExitProps) {
  const params = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const taskId = parseId(params.taskId)
  if (taskId == null) {
    return <ErrorBanner error={INVALID_TASK_ID_MESSAGE} />
  }
  return (
    <TaskRunList taskId={taskId} onExit={() => void navigate(props.exitPath)} />
  )
}

function UploadTaskSubmitRoute(props: ExitProps) {
  const params = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const taskId = parseId(params.taskId)
  if (taskId == null) {
    return <ErrorBanner error={INVALID_TASK_ID_MESSAGE} />
  }
  return (
    <UploadTaskSubmitPage
      taskId={taskId}
      onExit={() => void navigate(props.exitPath)}
    />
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
 * A task's run list, each run's detail, and the page that submits a batch to an Upload Task. Their
 * "Back to All Tasks" goes to `exitPath`, by default the host's root, where its task list is.
 */
export function getTaskRunRoutes(exitPath = '/'): RouteObject[] {
  return [
    {
      path: TASK_RUNS_ROUTE,
      element: <TaskRunListRoute exitPath={exitPath} />,
    },
    { path: TASK_RUN_ROUTE, element: <TaskRunDetailRoute /> },
    {
      path: SUBMIT_TO_TASK_ROUTE,
      element: <UploadTaskSubmitRoute exitPath={exitPath} />,
    },
  ]
}
