import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetCurationTask } from '@/synapse-queries/curation/task/useCurationTask'
import { Alert, Stack } from '@mui/material'
import {
  CurationTask,
  instanceOfExternalExecutionTaskProperties,
  instanceOfUploadTaskProperties,
} from '@sage-bionetworks/synapse-client'
import { useNavigate, useParams } from 'react-router'
import {
  EDIT_CURATION_TASK_PAGE_DESCRIPTION,
  EDIT_CURATION_TASK_PAGE_TITLE,
  EXTERNAL_EXECUTION_TASK_READ_ONLY_MESSAGE,
} from '../utils/constants'
import { getCurateTaskConcreteType } from '../utils/types'
import ComputeTaskForm from './ComputeTaskForm'
import CurateTaskForm from './CurateTaskForm'
import TaskFormHeader from './TaskFormHeader'
import UploadTaskForm from './UploadTaskForm'

function getFormComponent(task: CurationTask) {
  const properties = task.taskProperties
  if (getCurateTaskConcreteType(properties) !== undefined) {
    return CurateTaskForm
  }
  if (properties && instanceOfUploadTaskProperties(properties)) {
    return UploadTaskForm
  }
  // Saving an External Execution task records its run-as user's consent to its executor again, and
  // no form shows that consent, so such a task has no form.
  if (properties && instanceOfExternalExecutionTaskProperties(properties)) {
    return undefined
  }
  return ComputeTaskForm
}

/**
 * Page for editing an existing curation task, reached via `edit/:taskId` on a host page's router (see
 * `getMetadataTasksRoutes`/`curatorDashboardRoutes`). Fetches the task and dispatches to
 * `CurateTaskForm`, `UploadTaskForm` or `ComputeTaskForm` based on the task's category (falling back to
 * `ComputeTaskForm`, which handles the "unrecognized category" case, for any task that is none of these).
 * An External Execution task is shown read-only.
 */
export default function EditCurationTaskPage() {
  const { taskId } = useParams<{ taskId: string }>()
  const parsedTaskId = taskId ? Number(taskId) : undefined
  const navigate = useNavigate()

  const {
    data: task,
    isLoading,
    error,
  } = useGetCurationTask(parsedTaskId ?? 0, {
    enabled: parsedTaskId != null,
  })

  function exit() {
    navigate('..')
  }

  if (parsedTaskId == null || error) {
    return <ErrorBanner error={error ?? 'Invalid task ID'} />
  }

  if (isLoading || task == null) {
    return <SynapseSpinner size={50} />
  }

  const FormComponent = getFormComponent(task)
  if (FormComponent == null) {
    return (
      <Stack sx={{ gap: 3 }}>
        <TaskFormHeader onExit={exit} pageTitle={task.dataType} />
        <Alert severity="info">
          {EXTERNAL_EXECUTION_TASK_READ_ONLY_MESSAGE}
        </Alert>
      </Stack>
    )
  }

  return (
    <FormComponent
      key={parsedTaskId}
      task={task}
      pageTitle={EDIT_CURATION_TASK_PAGE_TITLE}
      pageDescription={EDIT_CURATION_TASK_PAGE_DESCRIPTION}
      onSaved={exit}
      onDeleted={exit}
      onCancel={exit}
      onExit={exit}
    />
  )
}
