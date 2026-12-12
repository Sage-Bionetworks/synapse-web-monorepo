import ColumnHeader from '@/components/TanStackTable/ColumnHeader'
import InfiniteTanStackTableContent from '@/components/TanStackTable/InfiniteTanStackTableContent'
import UserOrTeamChip from '@/features/curator/dashboard/components/UserOrTeamChip'
import { useGetCurationTask } from '@/synapse-queries/curation/task/useCurationTask'
import {
  getTaskRunPollInterval,
  useGetCurationTaskRunsInfinite,
  useStartCurationTaskRun,
} from '@/synapse-queries/curation/task/useTaskRun'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import { Alert, Box, Button, Link, Stack } from '@mui/material'
import {
  CurationTask,
  instanceOfExternalExecutionTaskProperties,
  ListTaskRunResponse,
  TaskRun,
} from '@sage-bionetworks/synapse-client'
import { InfiniteData } from '@tanstack/react-query'
import {
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import uniqBy from 'lodash-es/uniqBy'
import { useMemo } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import TaskFormHeader from '../create-task/TaskFormHeader'
import {
  NO_TASK_RUNS_MESSAGE,
  START_RUN_LABEL,
  TASK_RUN_FIELD_LABELS,
  TASK_RUN_TRIGGER_LABELS,
  TASK_RUNS_LOAD_ERROR_TITLE,
  TASK_RUNS_PAGE_TITLE,
} from '../utils/constants'
import { getTaskRunPath } from './taskRunPaths'
import { TaskRunProgress, TaskRunStateChips } from './TaskRunStatus'

const columnHelper = createColumnHelper<TaskRun>()

const columns = [
  columnHelper.accessor('runId', {
    header: props => <ColumnHeader {...props} title="Run" />,
    cell: ({ row, getValue }) => (
      <Link
        component={RouterLink}
        to={getTaskRunPath(row.original.taskId!, getValue()!)}
      >
        {getValue()}
      </Link>
    ),
    enableColumnFilter: false,
  }),
  columnHelper.display({
    id: 'state',
    header: props => <ColumnHeader {...props} title="State" />,
    cell: ({ row }) => <TaskRunStateChips run={row.original} />,
  }),
  columnHelper.accessor('trigger', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.trigger} />
    ),
    cell: ({ getValue }) => {
      const trigger = getValue()
      return trigger ? TASK_RUN_TRIGGER_LABELS[trigger] : null
    },
    enableColumnFilter: false,
  }),
  columnHelper.accessor('submittedBy', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.submittedBy} />
    ),
    cell: ({ getValue }) => {
      const submittedBy = getValue()
      return submittedBy ? <UserOrTeamChip principalId={submittedBy} /> : null
    },
    enableColumnFilter: false,
  }),
  columnHelper.accessor('batchId', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.batchId} />
    ),
    enableColumnFilter: false,
  }),
  columnHelper.display({
    id: 'progress',
    header: props => <ColumnHeader {...props} title="Progress" />,
    cell: ({ row }) => <TaskRunProgress run={row.original} />,
  }),
  columnHelper.accessor('createdOn', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.createdOn} />
    ),
    cell: ({ getValue }) => formatOptionalDate(getValue()),
    enableColumnFilter: false,
  }),
  columnHelper.accessor('modifiedOn', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.modifiedOn} />
    ),
    cell: ({ getValue }) => formatOptionalDate(getValue()),
    enableColumnFilter: false,
  }),
]

// Only the newest runs can still change, so an old run that stays active doesn't keep every loaded
// page polling.
function getRunListPollInterval(
  data: InfiniteData<ListTaskRunResponse> | undefined,
) {
  return getTaskRunPollInterval(data?.pages[0]?.page ?? [])
}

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

  // Pages are offsets into a newest-first list, so a run created after the first page loaded shifts
  // every later page by one, and the next page repeats a run.
  const runs = useMemo(
    () =>
      uniqBy(
        data?.pages.flatMap(page => page.page ?? []),
        run => run.runId,
      ),
    [data],
  )
  const table = useReactTable<TaskRun>({
    data: runs,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: run => String(run.runId),
    enableSorting: false,
  })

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
