import ColumnHeader from '@/components/TanStackTable/ColumnHeader'
import InfiniteTanStackTableContent from '@/components/TanStackTable/InfiniteTanStackTableContent'
import UserOrTeamChip from '@/features/curator/dashboard/components/UserOrTeamChip'
import {
  getTaskRunPollInterval,
  useGetTaskRunEventsInfinite,
} from '@/synapse-queries/curation/task/useTaskRun'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import { Stack, Typography } from '@mui/material'
import { TaskRun, TaskRunEvent } from '@sage-bionetworks/synapse-client'
import {
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useMemo } from 'react'
import {
  NO_TASK_RUN_EVENTS_MESSAGE,
  TASK_RUN_EVENT_TYPE_LABELS,
  TASK_RUN_EVENTS_LOAD_ERROR_TITLE,
  TASK_RUN_EVENTS_TITLE,
} from '../utils/constants'

function EventDetail(props: { event: TaskRunEvent }) {
  const { principalId, attempt, httpStatus, message } = props.event
  const details = [
    attempt != null && `Attempt ${attempt}`,
    httpStatus != null && `HTTP ${httpStatus}`,
    message,
  ].filter(Boolean)
  return (
    <Stack
      direction="row"
      sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
    >
      {principalId && <UserOrTeamChip principalId={principalId} />}
      {details.length > 0 && (
        <Typography variant="body1">{details.join(' · ')}</Typography>
      )}
    </Stack>
  )
}

const columnHelper = createColumnHelper<TaskRunEvent>()

const columns = [
  columnHelper.accessor('occurredOn', {
    header: props => <ColumnHeader {...props} title="Time" />,
    cell: ({ getValue }) => formatOptionalDate(getValue()),
    enableColumnFilter: false,
  }),
  columnHelper.accessor('type', {
    header: props => <ColumnHeader {...props} title="Event" />,
    // An event type that a newer server added is shown by its name
    cell: ({ getValue }) => {
      const type = getValue()
      const labels: Partial<Record<string, string>> = TASK_RUN_EVENT_TYPE_LABELS
      return type && (labels[type] ?? type)
    },
    enableColumnFilter: false,
  }),
  columnHelper.display({
    id: 'detail',
    header: props => <ColumnHeader {...props} title="Detail" />,
    cell: ({ row }) => <EventDetail event={row.original} />,
  }),
]

export type TaskRunEventTimelineProps = {
  run: TaskRun
}

/**
 * What happened to a run, oldest first, a page at a time. It refreshes while the run is PENDING or
 * RUNNING, and when it mounts, so a host that remounts it when the run changes shows the event that
 * changed it.
 */
export function TaskRunEventTimeline(props: TaskRunEventTimelineProps) {
  const { run } = props
  // ponytail: each refresh refetches every loaded page, though only the last can change, since the
  // list pages by offset; poll only the tail with an after-event cursor (a Synapse change) if long
  // runs' event counts make that costly.
  const query = useGetTaskRunEventsInfinite(run.taskId!, run.runId!, {
    refetchOnMount: 'always',
    // A function, so the interval backs off once the run goes quiet, though a quiet run doesn't re-render this.
    refetchInterval: () => getTaskRunPollInterval([run]),
  })
  const { data } = query
  const events = useMemo(
    () => data?.pages.flatMap(page => page.page ?? []) ?? [],
    [data],
  )
  const table = useReactTable<TaskRunEvent>({
    data: events,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: event => String(event.eventId),
    enableSorting: false,
  })

  return (
    <Stack>
      <Typography variant="headline3" component="h2">
        {TASK_RUN_EVENTS_TITLE}
      </Typography>
      <InfiniteTanStackTableContent
        table={table}
        query={query}
        emptyMessage={NO_TASK_RUN_EVENTS_MESSAGE}
        errorTitle={TASK_RUN_EVENTS_LOAD_ERROR_TITLE}
      />
    </Stack>
  )
}

export default TaskRunEventTimeline
