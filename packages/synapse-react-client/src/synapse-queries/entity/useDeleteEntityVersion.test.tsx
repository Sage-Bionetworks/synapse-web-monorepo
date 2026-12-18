import { getDeleteEntityVersionHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { useQuery } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useDeleteEntityVersion } from './useDeleteEntityVersion'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_ID = 'syn100'
const { keyFactory } = MOCK_CONTEXT_VALUE

function setUp() {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const keys = {
    versions: keyFactory.getEntityVersionsQueryKey(ENTITY_ID),
    current: keyFactory.getEntityVersionQueryKey(ENTITY_ID),
    deleted: keyFactory.getEntityVersionQueryKey(ENTITY_ID, 2),
    other: keyFactory.getEntityVersionQueryKey(ENTITY_ID, 1),
  }
  for (const key of Object.values(keys)) {
    queryClient.setQueryData(key, 'cached')
  }
  const onSuccess = vi.fn()
  const { result } = renderHook(() => useDeleteEntityVersion({ onSuccess }), {
    wrapper: wrapperFn,
  })
  const isInvalidated = (queryKey: readonly unknown[]) =>
    queryClient.getQueryState(queryKey)?.isInvalidated
  return { result, keys, onSuccess, isInvalidated }
}

describe('useDeleteEntityVersion', () => {
  it('deletes the version, invalidates the entity and forwards every onSuccess argument', async () => {
    const deleteRequest = vi.fn()
    server.use(
      getDeleteEntityVersionHandler(REPO_ENDPOINT, {
        onRequest: deleteRequest,
      }),
    )
    const { result, keys, onSuccess, isInvalidated } = setUp()
    const variables = { entityId: ENTITY_ID, versionNumber: 2 }

    act(() => result.current.mutate(variables))

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(deleteRequest).toHaveBeenCalledWith(ENTITY_ID, 2)
    expect(onSuccess.mock.calls[0].slice(0, 2)).toEqual([undefined, variables])
    // TanStack's context arguments follow the variables
    expect(onSuccess.mock.calls[0].length).toBeGreaterThan(2)
    for (const key of Object.values(keys)) {
      expect(isInvalidated(key)).toBe(true)
    }
  })

  it("refetches the shown entity queries except those of the deleted version and the table's query results", async () => {
    server.use(getDeleteEntityVersionHandler(REPO_ENDPOINT))
    const { wrapperFn } = createWrapperAndQueryClient()
    const fetchVersions = vi.fn(() => Promise.resolve('versions'))
    const fetchDeletedVersion = vi.fn(() => Promise.resolve('deleted'))
    const fetchDeletedVersionByString = vi.fn(() => Promise.resolve('deleted'))
    const fetchTableQueryResult = vi.fn(() => Promise.resolve('rows'))
    const { result } = renderHook(
      () => {
        const versions = useQuery({
          queryKey: keyFactory.getEntityVersionsQueryKey(ENTITY_ID),
          queryFn: fetchVersions,
        })
        const deletedVersion = useQuery({
          queryKey: keyFactory.getEntityVersionQueryKey(ENTITY_ID, 2),
          queryFn: fetchDeletedVersion,
        })
        const deletedVersionByString = useQuery({
          queryKey: keyFactory.getEntityVersionQueryKey(ENTITY_ID, '2'),
          queryFn: fetchDeletedVersionByString,
        })
        const tableQueryResult = useQuery({
          queryKey: keyFactory.getEntityTableQueryResultQueryKey(
            {
              entityId: ENTITY_ID,
              concreteType:
                'org.sagebionetworks.repo.model.table.QueryBundleRequest',
              query: { sql: `SELECT * FROM ${ENTITY_ID}.2` },
              partMask: 0,
            },
            false,
          ),
          queryFn: fetchTableQueryResult,
        })
        const mutation = useDeleteEntityVersion()
        return {
          versions,
          deletedVersion,
          deletedVersionByString,
          tableQueryResult,
          mutation,
        }
      },
      { wrapper: wrapperFn },
    )
    await waitFor(() => expect(result.current.versions.isSuccess).toBe(true))
    await waitFor(() =>
      expect(result.current.deletedVersion.isSuccess).toBe(true),
    )
    await waitFor(() =>
      expect(result.current.deletedVersionByString.isSuccess).toBe(true),
    )
    await waitFor(() =>
      expect(result.current.tableQueryResult.isSuccess).toBe(true),
    )

    act(() =>
      result.current.mutation.mutate({ entityId: ENTITY_ID, versionNumber: 2 }),
    )

    await waitFor(() => expect(result.current.mutation.isSuccess).toBe(true))
    expect(fetchVersions).toHaveBeenCalledTimes(2)
    expect(fetchDeletedVersion).toHaveBeenCalledTimes(1)
    expect(fetchDeletedVersionByString).toHaveBeenCalledTimes(1)
    // The shown query names the deleted snapshot, so it is left until the page asks for it again
    expect(fetchTableQueryResult).toHaveBeenCalledTimes(1)
    expect(result.current.tableQueryResult.isStale).toBe(true)
  })
  it('reports a failed deletion', async () => {
    server.use(
      getDeleteEntityVersionHandler(REPO_ENDPOINT, {
        status: 403,
        reason: 'Not allowed',
      }),
    )
    const { result, onSuccess, keys, isInvalidated } = setUp()

    act(() => result.current.mutate({ entityId: ENTITY_ID, versionNumber: 2 }))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.reason).toBe('Not allowed')
    expect(onSuccess).not.toHaveBeenCalled()
    expect(isInvalidated(keys.versions)).toBe(false)
  })
})
