import ColumnHeader from '@/components/TanStackTable/ColumnHeader'
import InfiniteTanStackTableContent from '@/components/TanStackTable/InfiniteTanStackTableContent'
import { useGetCurationTask } from '@/synapse-queries/curation/task/useCurationTask'
import {
  useGetCurationTaskRunsInfinite,
  useStartCurationTaskRun,
} from '@/synapse-queries/curation/task/useTaskRun'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import { Alert, Box, Button, Stack } from '@mui/material'
import {
  CurationTask,
  instanceOfExternalExecutionTaskProperties,
} from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'
import TaskFormHeader from '../create-task/TaskFormHeader'
import {
  NO_TASK_RUNS_MESSAGE,
  START_RUN_LABEL,
  TASK_RUN_FIELD_LABELS,
  TASK_RUN_TRIGGER_LABELS,
  TASK_RUNS_LOAD_ERROR_TITLE,
  TASK_RUNS_PAGE_TITLE,
} from '../utils/constants'
import {
  getRunListPollInterval,
  taskRunColumnHelper,
  taskRunColumns,
  useTaskRunTable,
} from './taskRunTable'
import { getTaskRunPath } from './taskRunPaths'
import { TaskRunProgress } from './TaskRunStatus'

const columns = [
  taskRunColumns.run,
  taskRunColumns.state,
  taskRunColumnHelper.accessor('trigger', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.trigger} />
    ),
    cell: ({ getValue }) => {
      const trigger = getValue()
      return trigger ? TASK_RUN_TRIGGER_LABELS[trigger] : null
    },
    enableColumnFilter: false,
  }),
  taskRunColumns.submittedBy,
  taskRunColumns.batchId,
  taskRunColumnHelper.display({
    id: 'progress',
    header: props => <ColumnHeader {...props} title="Progress" />,
    cell: ({ row }) => <TaskRunProgress run={row.original} />,
  }),
  taskRunColumns.createdOn,
  taskRunColumnHelper.accessor('modifiedOn', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.modifiedOn} />
    ),
    cell: ({ getValue }) => formatOptionalDate(getValue()),
    enableColumnFilter: false,
  }),
]

/** Whether the current user may start a MANUAL run: the task must be an External Execution task they run as. */
function useCanStartRun(task: CurationTask | undefined) {
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const properties = task?.taskProperties
  return (
    properties != null &&
    instanceOfExternalExecutionTaskProperties(properties) &&
    properties.runAsPrincipalId != null &&
    properties.runAsPrincipalId.toString() === currentUserProfile?.ownerId
  )
}

export type TaskRunListProps = {
  taskId: number
  /** Shows a "Back to All Tasks" button that calls this. */
  onExit?: () => void
}

/**
 * A task's runs, newest first, a page at a time. The list refreshes while a run on its first page is
 * PENDING or RUNNING. The run-as user of an External Execution task can start a run from here.
 */
export function TaskRunList(props: TaskRunListProps) {
  const { taskId, onExit } = props
  const navigate = useNavigate()
  const { data: task } = useGetCurationTask(taskId)
  const canStartRun = useCanStartRun(task)
  const {
    mutate: startRun,
    isPending: isStartPending,
    error: startError,
  } = useStartCurationTaskRun({
    onSuccess: run => void navigate(getTaskRunPath(taskId, run.runId!)),
  })
  const query = useGetCurationTaskRunsInfinite(taskId, {
    refetchInterval: query => getRunListPollInterval(query.state.data),
  })
  const { data } = query

  const table = useTaskRunTable(data, columns)

  return (
    <Stack sx={{ gap: 3 }}>
      <TaskFormHeader
        onExit={onExit}
        pageTitle={TASK_RUNS_PAGE_TITLE}
        pageDescription={task?.dataType}
      />
      {canStartRun && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            loading={isStartPending}
            onClick={() => startRun(taskId)}
          >
            {START_RUN_LABEL}
          </Button>
        </Box>
      )}
      {startError && <Alert severity="error">{startError.reason}</Alert>}
      <InfiniteTanStackTableContent
        table={table}
        query={query}
        emptyMessage={NO_TASK_RUNS_MESSAGE}
        errorTitle={TASK_RUNS_LOAD_ERROR_TITLE}
      />
    </Stack>
  )
}

export default TaskRunList
