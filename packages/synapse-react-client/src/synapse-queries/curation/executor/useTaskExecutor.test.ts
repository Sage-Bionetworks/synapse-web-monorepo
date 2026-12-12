import {
  createMockNextTaskExecutorRegistration,
  createMockTaskExecutorRegistration,
  MOCK_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import { getTaskExecutorHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { OAuthScope } from '@sage-bionetworks/synapse-client'
import { QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import {
  useCreateTaskExecutor,
  useDeleteTaskExecutor,
  useGetTaskExecutor,
  useGetTaskExecutorsInfinite,
  useUpdateTaskExecutor,
} from './useTaskExecutor'

const executor = createMockTaskExecutorRegistration()
const executorKey = MOCK_CONTEXT_VALUE.keyFactory.getTaskExecutorKey(
  MOCK_TASK_EXECUTOR_ID,
)
const executorListKey = MOCK_CONTEXT_VALUE.keyFactory.getTaskExecutorListKey()

function seedExecutorList(queryClient: QueryClient) {
  queryClient.setQueryData(executorListKey, {
    pages: [{ page: [] }],
    pageParams: [undefined],
  })
}

const onCreate = vi.fn()
const onUpdate = vi.fn()
const onDelete = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  server.use(...getTaskExecutorHandlers({ onCreate, onUpdate, onDelete }))
})

describe('useTaskExecutor', () => {
  it('gets an executor by ID', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetTaskExecutor(MOCK_TASK_EXECUTOR_ID),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(executor)
  })

  it('fails with 404 for an executor that is not registered', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useGetTaskExecutor('unknown'), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.status).toBe(404)
  })

  it('pages through the registered executors', async () => {
    const executors = [
      executor,
      createMockNextTaskExecutorRegistration(),
      createMockTaskExecutorRegistration({ executorId: 'rapid-qc' }),
    ]
    server.use(...getTaskExecutorHandlers({ executors, pageSize: 2 }))
    const { result } = renderHook(() => useGetTaskExecutorsInfinite(), {
      wrapper: createWrapperAndQueryClient().wrapperFn,
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0].page).toEqual(executors.slice(0, 2))

    // call under test
    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.data?.pages[1].page).toEqual(executors.slice(2))
    expect(result.current.hasNextPage).toBe(false)
  })

  it('creates an executor and caches the registration', async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    seedExecutorList(queryClient)
    const { result } = renderHook(() => useCreateTaskExecutor(), {
      wrapper: wrapperFn,
    })

    // call under test
    result.current.mutate(executor)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onCreate).toHaveBeenCalledWith(executor)
    expect(result.current.data).toEqual(executor)
    expect(queryClient.getQueryData(executorKey)).toEqual(executor)
    expect(queryClient.getQueryState(executorListKey)?.isInvalidated).toBe(true)
  })

  it('updates an executor by its ID and caches the registration', async () => {
    const updated = { ...executor, scopes: [OAuthScope.view] }
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    seedExecutorList(queryClient)
    const { result } = renderHook(() => useUpdateTaskExecutor(), {
      wrapper: wrapperFn,
    })

    // call under test
    result.current.mutate(updated)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onUpdate).toHaveBeenCalledWith(updated, MOCK_TASK_EXECUTOR_ID)
    expect(queryClient.getQueryData(executorKey)).toEqual(updated)
    expect(queryClient.getQueryState(executorListKey)?.isInvalidated).toBe(true)
  })

  it('deletes an executor and drops it from the cache', async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    queryClient.setQueryData(executorKey, executor)
    seedExecutorList(queryClient)
    const onSuccess = vi.fn()
    const { result } = renderHook(() => useDeleteTaskExecutor({ onSuccess }), {
      wrapper: wrapperFn,
    })

    // call under test
    result.current.mutate(MOCK_TASK_EXECUTOR_ID)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onDelete).toHaveBeenCalledWith(MOCK_TASK_EXECUTOR_ID)
    expect(queryClient.getQueryData(executorKey)).toBeUndefined()
    expect(queryClient.getQueryState(executorListKey)?.isInvalidated).toBe(true)
    expect(onSuccess).toHaveBeenCalled()
  })
})
