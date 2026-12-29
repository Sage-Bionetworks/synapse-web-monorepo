import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  Entity,
  FOLDER_CONCRETE_TYPE_VALUE,
  PROJECT_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useDeleteEntity, useUpdateCurrentEntity } from './useEntity'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const folder: Entity = {
  id: 'syn1',
  name: 'Folder',
  parentId: 'syn2',
  concreteType: FOLDER_CONCRETE_TYPE_VALUE,
}
const project: Entity = {
  id: 'syn3',
  name: 'Project',
  parentId: 'syn4',
  concreteType: PROJECT_CONCRETE_TYPE_VALUE,
}

describe('useDeleteEntity', () => {
  it('invalidates the trash can, where the deleted entity now is', async () => {
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(folder),
      ),
      http.delete(
        `${REPO_ENDPOINT}${ENTITY_ID(':id')}`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const trashCanQueryKey =
      MOCK_CONTEXT_VALUE.keyFactory.getTrashCanItemsQueryKey()
    queryClient.setQueryData(trashCanQueryKey, { results: [] })

    const { result } = renderHook(() => useDeleteEntity(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(folder.id!)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(trashCanQueryKey)?.isInvalidated).toBe(
      true,
    )
  })

  it("invalidates every list of the user's projects, which a deleted project leaves", async () => {
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(project),
      ),
      http.delete(
        `${REPO_ENDPOINT}${ENTITY_ID(':id')}`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const projectsQueryKey =
      MOCK_CONTEXT_VALUE.keyFactory.getMyProjectsQueryKey({
        filter: 'CREATED',
        sort: 'PROJECT_NAME',
      })
    queryClient.setQueryData(projectsQueryKey, { pages: [], pageParams: [] })

    const { result } = renderHook(() => useDeleteEntity(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(project.id!)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(projectsQueryKey)?.isInvalidated).toBe(
      true,
    )
  })
})

describe('useUpdateCurrentEntity', () => {
  it('saves the change to the current entity and, when it moves, refreshes both parents', async () => {
    const current: Entity = { ...folder, name: 'Current name', etag: 'e1' }
    const updateRequest = vi.fn()
    server.use(
      http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json(current),
      ),
      getUpdateEntityHandler(REPO_ENDPOINT, updateRequest),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const { keyFactory } = MOCK_CONTEXT_VALUE
    const parentKeys = ['syn2', 'syn9'].map(id =>
      keyFactory.getEntityQueryKey(id),
    )
    parentKeys.forEach(key => queryClient.setQueryData(key, {}))

    const { result } = renderHook(() => useUpdateCurrentEntity<Entity>(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      entityId: folder.id!,
      change: entity => ({ ...entity, parentId: 'syn9' }),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(updateRequest).toHaveBeenCalledWith({ ...current, parentId: 'syn9' })
    expect(result.current.data?.previousEntity.parentId).toBe('syn2')
    parentKeys.forEach(key =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
  })
})
