import ColumnHeader from '@/components/TanStackTable/ColumnHeader'
import UserOrTeamChip from '@/features/curator/dashboard/components/UserOrTeamChip'
import { getTaskRunPollInterval } from '@/synapse-queries/curation/task/useTaskRun'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import { Link, Skeleton } from '@mui/material'
import { ListTaskRunResponse, TaskRun } from '@sage-bionetworks/synapse-client'
import { UserGroupHeader } from '@sage-bionetworks/synapse-types'
import { InfiniteData } from '@tanstack/react-query'
import {
  ColumnDef,
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import uniqBy from 'lodash-es/uniqBy'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'
import { TASK_RUN_FIELD_LABELS } from '../utils/constants'
import { getTaskRunPath } from './taskRunPaths'
import { TaskRunStateChips } from './TaskRunStatus'

export const taskRunColumnHelper = createColumnHelper<TaskRun>()

/** Headers that a list of runs fetched for its user chips, by principal ID. */
export type TaskRunUserGroupHeaders = {
  byPrincipalId: ReadonlyMap<string, UserGroupHeader>
  isPending: boolean
}

/**
 * A column of the user a run field names, as a chip. With `userGroupHeaders`, a chip shows its
 * header from them, and fetches its own only when they don't have it.
 */
export function getTaskRunUserColumn(
  field: 'submittedBy' | 'runAs',
  title: string,
  userGroupHeaders?: TaskRunUserGroupHeaders,
) {
  return taskRunColumnHelper.accessor(field, {
    header: props => <ColumnHeader {...props} title={title} />,
    cell: ({ getValue }) => {
      const principalId = getValue()
      if (!principalId) {
        return null
      }
      const userGroupHeader = userGroupHeaders?.byPrincipalId.get(principalId)
      if (userGroupHeader == null && userGroupHeaders?.isPending) {
        return <Skeleton width={125} height={30} />
      }
      return (
        <UserOrTeamChip
          principalId={principalId}
          userGroupHeader={userGroupHeader}
        />
      )
    },
    enableColumnFilter: false,
  })
}

/** The columns that every list of runs shows. */
export const taskRunColumns = {
  run: taskRunColumnHelper.accessor('runId', {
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
  state: taskRunColumnHelper.display({
    id: 'state',
    header: props => <ColumnHeader {...props} title="State" />,
    cell: ({ row }) => <TaskRunStateChips run={row.original} />,
  }),
  submittedBy: getTaskRunUserColumn(
    'submittedBy',
    TASK_RUN_FIELD_LABELS.submittedBy,
  ),
  batchId: taskRunColumnHelper.accessor('batchId', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.batchId} />
    ),
    enableColumnFilter: false,
  }),
  createdOn: taskRunColumnHelper.accessor('createdOn', {
    header: props => (
      <ColumnHeader {...props} title={TASK_RUN_FIELD_LABELS.createdOn} />
    ),
    cell: ({ getValue }) => formatOptionalDate(getValue()),
    enableColumnFilter: false,
  }),
}

/**
 * How often to refresh a list of runs. Only the newest runs, on its first page, can still change, so
 * an old run that stays active doesn't keep every loaded page polling.
 */
export function getRunListPollInterval(
  data: InfiniteData<ListTaskRunResponse> | undefined,
) {
  return getTaskRunPollInterval(data?.pages[0]?.page ?? [])
}

/**
 * Every loaded page's runs, each once: pages are offsets into a newest-first list, so a run created
 * after the first page loaded shifts every later page by one, and the next page repeats a run.
 */
function getLoadedRuns(data: InfiniteData<ListTaskRunResponse> | undefined) {
  return uniqBy(
    data?.pages.flatMap(page => page.page ?? []),
    run => run.runId,
  )
}

/** The table of a list of runs: every loaded page's runs, each once, in `columns`, unsorted. */
export function useTaskRunTable(
  data: InfiniteData<ListTaskRunResponse> | undefined,
  columns: ColumnDef<TaskRun, any>[],
) {
  const runs = useMemo(() => getLoadedRuns(data), [data])
  return useReactTable<TaskRun>({
    data: runs,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: run => String(run.runId),
    enableSorting: false,
  })
}
