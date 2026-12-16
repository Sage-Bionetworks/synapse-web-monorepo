import {
  useDeleteTaskExecutor,
  useGetTaskExecutorsInfinite,
} from '@/synapse-queries/curation/executor/useTaskExecutor'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material'
import {
  ExternalExecutionTaskPropertiesConcreteTypeEnum,
  TaskExecutorRegistration,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import {
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ConfirmationDialog } from '../ConfirmationDialog/ConfirmationDialog'
import ColumnHeader from '../TanStackTable/ColumnHeader'
import InfiniteTanStackTableContent from '../TanStackTable/InfiniteTanStackTableContent'

export const TASK_EXECUTORS_ROUTE = 'TaskExecutors'
/** The path segment that opens a new registration, so no executor may have it as its ID. */
export const NEW_TASK_EXECUTOR_SEGMENT = 'new'
export const NEW_TASK_EXECUTOR_ROUTE = `${TASK_EXECUTORS_ROUTE}/${NEW_TASK_EXECUTOR_SEGMENT}`
export const TASK_EXECUTOR_ROUTE = `${TASK_EXECUTORS_ROUTE}/:executorId`
export const TASK_EXECUTORS_PATH = `/${TASK_EXECUTORS_ROUTE}`
export const NEW_TASK_EXECUTOR_PATH = `/${NEW_TASK_EXECUTOR_ROUTE}`
export const getTaskExecutorPath = (executorId: string) =>
  `${TASK_EXECUTORS_PATH}/${encodeURIComponent(executorId)}`
const EXCHANGE_POLICY_SEGMENT = 'ExchangePolicy'
/** An OAuth client's exchange policy, keyed by the client, since a client needs one before its executor can be registered. */
export const TASK_EXECUTOR_EXCHANGE_POLICY_ROUTE = `${TASK_EXECUTORS_ROUTE}/${EXCHANGE_POLICY_SEGMENT}/:clientId`
export const getTaskExecutorExchangePolicyPath = (clientId: string) =>
  `${TASK_EXECUTORS_PATH}/${EXCHANGE_POLICY_SEGMENT}/${encodeURIComponent(clientId)}`
export const EXCHANGE_POLICY_LINK_LABEL = 'Exchange Policy'
export const REGISTER_TASK_EXECUTOR_LABEL = 'Register Executor'

/** The task types an executor can support, each by the concreteType of the task's properties. */
export const TASK_PROPERTIES_TYPES = [
  {
    concreteType:
      UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties,
    label: 'Upload',
  },
  {
    concreteType:
      ExternalExecutionTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_ExternalExecutionTaskProperties,
    label: 'External Execution',
  },
]

export function getTaskPropertiesTypeLabel(concreteType: string) {
  return (
    TASK_PROPERTIES_TYPES.find(type => type.concreteType === concreteType)
      ?.label ?? concreteType
  )
}

export function getLaunchTypeLabel(executor: TaskExecutorRegistration) {
  return executor.launch ? 'cirro' : 'https'
}

const columnHelper = createColumnHelper<TaskExecutorRegistration>()

function getColumns(onDelete: (executorId: string) => void) {
  return [
    columnHelper.accessor('executorId', {
      header: props => <ColumnHeader {...props} title={'Executor ID'} />,
      cell: ({ getValue }) => (
        <Link to={getTaskExecutorPath(getValue()!)}>{getValue()}</Link>
      ),
      enableColumnFilter: false,
    }),
    columnHelper.display({
      id: 'launchType',
      header: props => <ColumnHeader {...props} title={'Launch Type'} />,
      cell: ({ row }) => (
        <Chip size={'small'} label={getLaunchTypeLabel(row.original)} />
      ),
    }),
    columnHelper.display({
      id: 'url',
      header: props => <ColumnHeader {...props} title={'Endpoint'} />,
      cell: ({ row }) =>
        row.original.endpointUrl ?? row.original.launch?.launchUrl,
    }),
    columnHelper.accessor('supportedTaskProperties', {
      header: props => <ColumnHeader {...props} title={'Task Types'} />,
      cell: ({ getValue }) =>
        getValue()?.map(getTaskPropertiesTypeLabel).join(', '),
      enableColumnFilter: false,
    }),
    columnHelper.accessor('description', {
      header: props => <ColumnHeader {...props} title={'Description'} />,
      enableColumnFilter: false,
    }),
    columnHelper.accessor('modifiedOn', {
      header: props => <ColumnHeader {...props} title={'Modified'} />,
      cell: ({ getValue }) => formatOptionalDate(getValue()),
      enableColumnFilter: false,
    }),
    columnHelper.display({
      id: 'actions',
      header: () => null,
      cell: ({ row }) => (
        <Stack direction={'row'} sx={{ gap: 1 }}>
          <Button
            size={'small'}
            component={Link}
            to={getTaskExecutorExchangePolicyPath(row.original.oauthClientId!)}
          >
            {EXCHANGE_POLICY_LINK_LABEL}
          </Button>
          <Button
            size={'small'}
            color={'error'}
            onClick={() => onDelete(row.original.executorId!)}
          >
            Delete
          </Button>
        </Stack>
      ),
    }),
  ]
}

/** The executor registry: every registration, with links to edit each one, delete, and register a new one. */
export function TaskExecutorTable() {
  const navigate = useNavigate()
  const [executorIdToDelete, setExecutorIdToDelete] = useState<string>()
  const query = useGetTaskExecutorsInfinite()
  const { data } = query
  const {
    mutate: deleteExecutor,
    isPending: isDeletePending,
    error: deleteError,
    reset: resetDelete,
  } = useDeleteTaskExecutor({
    onSuccess: () => setExecutorIdToDelete(undefined),
  })

  const executors = useMemo(
    () => data?.pages.flatMap(page => page.page ?? []) ?? [],
    [data],
  )
  const columns = useMemo(
    () =>
      getColumns(executorId => {
        resetDelete()
        setExecutorIdToDelete(executorId)
      }),
    [resetDelete],
  )

  const table = useReactTable<TaskExecutorRegistration>({
    data: executors,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: row => row.executorId ?? '',
    enableSorting: false,
  })

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          variant={'contained'}
          onClick={() => void navigate(NEW_TASK_EXECUTOR_PATH)}
        >
          {REGISTER_TASK_EXECUTOR_LABEL}
        </Button>
      </Box>
      <InfiniteTanStackTableContent
        table={table}
        query={query}
        emptyMessage={'No task executors are registered.'}
        errorTitle={"Sorry, we couldn't load the task executors."}
      />
      <ConfirmationDialog
        open={executorIdToDelete != null}
        title={'Delete task executor'}
        content={
          <Stack sx={{ gap: 2 }}>
            <Typography variant={'body1'}>
              Delete the registration of <strong>{executorIdToDelete}</strong>?
              Tasks that name it can no longer run until it is registered again.
            </Typography>
            {deleteError && (
              <Alert severity={'error'}>{deleteError.reason}</Alert>
            )}
          </Stack>
        }
        confirmButtonProps={{
          children: 'Delete',
          color: 'error',
          loading: isDeletePending,
        }}
        onConfirm={() => deleteExecutor(executorIdToDelete!)}
        onCancel={() => setExecutorIdToDelete(undefined)}
      />
    </Box>
  )
}

export default TaskExecutorTable
