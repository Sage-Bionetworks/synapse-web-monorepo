import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  ListTaskExecutorResponse,
  SynapseClientError,
  TaskExecutorRegistration,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryClient,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

/** Gets an executor's registration. Any signed-in user may read one. */
export function useGetTaskExecutor<TData = TaskExecutorRegistration>(
  executorId: string,
  options?: Partial<
    UseQueryOptions<TaskExecutorRegistration, SynapseClientError, TData>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTaskExecutorKey(executorId),
    queryFn: () =>
      synapseClient.curationTaskServicesClient.getRepoV1CurationExecutorExecutorId(
        { executorId },
      ),
  })
}

/** Lists the registered executors, ordered by executorId, one page at a time. Any signed-in user may list them. */
export function useGetTaskExecutorsInfinite<
  TData = InfiniteData<ListTaskExecutorResponse>,
>(
  options?: Partial<
    UseInfiniteQueryOptions<
      ListTaskExecutorResponse,
      SynapseClientError,
      TData,
      QueryKey,
      ListTaskExecutorResponse['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    ListTaskExecutorResponse,
    SynapseClientError,
    TData,
    QueryKey,
    ListTaskExecutorResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getTaskExecutorListKey(),
    queryFn: context =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationExecutorList({
        listTaskExecutorRequest: { nextPageToken: context.pageParam },
      }),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

async function cacheRegistration(
  queryClient: QueryClient,
  keyFactory: KeyFactory,
  registration: TaskExecutorRegistration,
) {
  queryClient.setQueryData(
    keyFactory.getTaskExecutorKey(registration.executorId!),
    registration,
  )
  await queryClient.invalidateQueries({
    queryKey: keyFactory.getTaskExecutorListKey(),
  })
}

/** Registers an executor. Only the Access and Compliance Team may register one. */
export function useCreateTaskExecutor(
  options?: Partial<
    UseMutationOptions<
      TaskExecutorRegistration,
      SynapseClientError,
      TaskExecutorRegistration
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: taskExecutorRegistration =>
      synapseClient.curationTaskServicesClient.postRepoV1CurationExecutor({
        taskExecutorRegistration,
      }),
    onSuccess: async (data, variables, ...rest) => {
      await cacheRegistration(queryClient, keyFactory, data)
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}

/** Updates an executor's registration. Only the Access and Compliance Team may change one. */
export function useUpdateTaskExecutor(
  options?: Partial<
    UseMutationOptions<
      TaskExecutorRegistration,
      SynapseClientError,
      TaskExecutorRegistration
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: taskExecutorRegistration =>
      synapseClient.curationTaskServicesClient.putRepoV1CurationExecutorExecutorId(
        {
          executorId: taskExecutorRegistration.executorId!,
          taskExecutorRegistration,
        },
      ),
    onSuccess: async (data, variables, ...rest) => {
      await cacheRegistration(queryClient, keyFactory, data)
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}

/** Deletes an executor's registration. Only the Access and Compliance Team may delete one. */
export function useDeleteTaskExecutor(
  options?: Partial<UseMutationOptions<void, SynapseClientError, string>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: executorId =>
      synapseClient.curationTaskServicesClient.deleteRepoV1CurationExecutorExecutorId(
        { executorId },
      ),
    onSuccess: async (data, executorId, ...rest) => {
      queryClient.removeQueries({
        queryKey: keyFactory.getTaskExecutorKey(executorId),
      })
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getTaskExecutorListKey(),
      })
      await options?.onSuccess?.(data, executorId, ...rest)
    },
  })
}
