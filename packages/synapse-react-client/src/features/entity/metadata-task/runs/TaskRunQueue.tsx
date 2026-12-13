import ColumnHeader from '@/components/TanStackTable/ColumnHeader'
import InfiniteTanStackTableContent from '@/components/TanStackTable/InfiniteTanStackTableContent'
import {
  TASK_RUN_IDLE_POLL_INTERVAL_MS,
  useGetTaskRunQueueInfinite,
} from '@/synapse-queries/curation/task/useTaskRun'
import { getUserGroupHeadersQuery } from '@/synapse-queries/user/useUserGroupHeader'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Link, MenuItem, Stack, TextField, Typography } from '@mui/material'
import {
  ListTaskRunResponse,
  TaskRunState,
} from '@sage-bionetworks/synapse-client'
import { UserGroupHeader } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  useQueries,
  useQueryClient,
  UseQueryResult,
} from '@tanstack/react-query'
import uniq from 'lodash-es/uniq'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import {
  ALL_TASK_RUN_STATES_LABEL,
  NO_QUEUED_TASK_RUNS_MESSAGE,
  RUN_AS_LABEL,
  TASK_RUN_FIELD_LABELS,
  TASK_RUN_QUEUE_LOAD_ERROR_TITLE,
  TASK_RUN_QUEUE_STATE_LABEL,
  TASK_RUN_STATE_CONFIG,
} from '../utils/constants'
import { getTaskRunsPath } from './taskRunPaths'
import {
  getRunListPollInterval,
  getTaskRunUserColumn,
  taskRunColumnHelper,
  taskRunColumns,
  TaskRunUserGroupHeaders,
  useTaskRunTable,
} from './taskRunTable'
import { getTraceId } from './traceContext'

export const TASK_RUN_QUEUE_ROUTE = 'TaskRuns'
export const TASK_RUN_QUEUE_PATH = `/${TASK_RUN_QUEUE_ROUTE}`
export const DEFAULT_TASK_RUN_QUEUE_STATE = TaskRunState.NEEDS_ATTENTION
/** The state picker's value for runs in every state. */
const ALL_STATES = ''

function getColumns(userGroupHeaders: TaskRunUserGroupHeaders) {
  return [
    taskRunColumnHelper.accessor('taskId', {
      header: props => (
        <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.taskId} />
      ),
      cell: ({ getValue }) => (
        <Link component={RouterLink} to={getTaskRunsPath(getValue()!)}>
          {getValue()}
        </Link>
      ),
      enableColumnFilter: false,
    }),
    taskRunColumns.run,
    taskRunColumns.state,
    taskRunColumnHelper.accessor('executorId', {
      header: props => (
        <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.executorId} />
      ),
      enableColumnFilter: false,
    }),
    getTaskRunUserColumn('runAs', RUN_AS_LABEL, userGroupHeaders),
    getTaskRunUserColumn(
      'submittedBy',
      TASK_RUN_FIELD_LABELS.submittedBy,
      userGroupHeaders,
    ),
    taskRunColumnHelper.accessor('attestationTextVersion', {
      header: props => (
        <ColumnHeader
          {...props}
          title={TASK_RUN_FIELD_LABELS.attestationTextVersion}
        />
      ),
      enableColumnFilter: false,
    }),
    taskRunColumns.batchId,
    taskRunColumns.createdOn,
    taskRunColumnHelper.accessor('traceparent', {
      header: props => (
        <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.traceparent} />
      ),
      cell: ({ getValue }) => (
        <Typography variant="smallText1" sx={{ fontFamily: 'monospace' }}>
          {getTraceId(getValue())}
        </Typography>
      ),
      enableColumnFilter: false,
    }),
  ]
}

function combineUserGroupHeaders(
  results: UseQueryResult<UserGroupHeader[]>[],
): TaskRunUserGroupHeaders {
  return {
    byPrincipalId: new Map(
      results
        .flatMap(result => result.data ?? [])
        .map(header => [header.ownerId, header]),
    ),
    isPending: results.some(result => result.isLoading),
  }
}

/** The users that each loaded page's runs name, less those that an earlier page names. */
function getNewPrincipalIdsByPage(
  data: InfiniteData<ListTaskRunResponse> | undefined,
) {
  const named = new Set<string>()
  return (data?.pages ?? [])
    .map(page => {
      const principalIds = uniq(
        (page.page ?? [])
          .flatMap(run => [run.runAs, run.submittedBy])
          .filter((id): id is string => id != null && !named.has(id)),
      )
      principalIds.forEach(id => named.add(id))
      return principalIds
    })
    .filter(principalIds => principalIds.length > 0)
}

/**
 * The headers of the users that the loaded runs name, a batch per page, since a page covers every
 * task and so names many users.
 */
function usePageUserGroupHeaders(
  data: InfiniteData<ListTaskRunResponse> | undefined,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()
  return useQueries({
    queries: getNewPrincipalIdsByPage(data).map(principalIds =>
      getUserGroupHeadersQuery(principalIds, {
        ...synapseContext,
        queryClient,
      }),
    ),
    combine: combineUserGroupHeaders,
  })
}

/**
 * ACT's list of every task's runs in one state, or in every state, newest first, a page at a time; it
 * opens on the runs that need attention. The list refreshes often while a run on its first page is
 * PENDING or RUNNING, and rarely otherwise, since runs move into a state on their own.
 */
export function TaskRunQueue() {
  const [state, setState] = useState<TaskRunState | typeof ALL_STATES>(
    DEFAULT_TASK_RUN_QUEUE_STATE,
  )
  const query = useGetTaskRunQueueInfinite(state || undefined, {
    refetchInterval: query =>
      getRunListPollInterval(query.state.data) ||
      TASK_RUN_IDLE_POLL_INTERVAL_MS,
  })
  const { data } = query
  const userGroupHeaders = usePageUserGroupHeaders(data)
  const columns = useMemo(
    () => getColumns(userGroupHeaders),
    [userGroupHeaders],
  )
  const table = useTaskRunTable(data, columns)

  return (
    <Stack sx={{ gap: 2 }}>
      <TextField
        select
        id="task-run-queue-state"
        label={TASK_RUN_QUEUE_STATE_LABEL}
        value={state}
        onChange={e => setState(e.target.value as TaskRunState)}
        size="small"
        sx={{ alignSelf: 'flex-start', minWidth: 220 }}
        slotProps={{
          select: { displayEmpty: true },
          inputLabel: { shrink: true },
        }}
      >
        <MenuItem value={ALL_STATES}>{ALL_TASK_RUN_STATES_LABEL}</MenuItem>
        {Object.entries(TASK_RUN_STATE_CONFIG).map(([value, { label }]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      <InfiniteTanStackTableContent
        table={table}
        query={query}
        emptyMessage={NO_QUEUED_TASK_RUNS_MESSAGE}
        errorTitle={TASK_RUN_QUEUE_LOAD_ERROR_TITLE}
      />
    </Stack>
  )
}

export default TaskRunQueue
