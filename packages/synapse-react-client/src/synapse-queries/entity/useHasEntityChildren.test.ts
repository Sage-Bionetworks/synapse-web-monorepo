import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useHasEntityChildren } from './useHasEntityChildren'

const CHILDREN_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/entity/children`
const TYPES = [EntityType.table, EntityType.entityview] as const

describe('useHasEntityChildren', () => {
  it.each([
    [1, true],
    [0, false],
  ])(
    'with %i children of the types, has children: %s',
    async (childCount, expected) => {
      const requests: unknown[] = []
      server.use(
        http.post(CHILDREN_URL, async ({ request }) => {
          requests.push(await request.json())
          return HttpResponse.json({
            page: Array.from({ length: childCount }, (_, i) => ({
              id: `syn${i}`,
            })),
          })
        }),
      )
      const { result } = renderHook(() => useHasEntityChildren('syn1', TYPES), {
        wrapper: createWrapper(),
      })
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      expect(result.current.hasChildren).toBe(expected)
      expect(requests).toEqual([
        expect.objectContaining({ parentId: 'syn1', includeTypes: [...TYPES] }),
      ])
    },
  )

  it('is undefined while loading and when the request fails', async () => {
    const response = Promise.withResolvers<void>()
    server.use(
      http.post(CHILDREN_URL, async () => {
        await response.promise
        return HttpResponse.json({ reason: 'Oops' }, { status: 500 })
      }),
    )
    const { result } = renderHook(() => useHasEntityChildren('syn1', TYPES), {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    expect(result.current.hasChildren).toBeUndefined()

    response.resolve()
    await waitFor(() => expect(result.current.error).toBeTruthy())
    expect(result.current.hasChildren).toBeUndefined()
  })

  it('makes no request when disabled', async () => {
    const requestedParentIds: string[] = []
    server.use(
      http.post(CHILDREN_URL, async ({ request }) => {
        const { parentId } = (await request.json()) as { parentId: string }
        requestedParentIds.push(parentId)
        return HttpResponse.json({ page: [] })
      }),
    )
    // An enabled check alongside the disabled one shows the handler would have seen a request
    const { result } = renderHook(
      () => ({
        disabled: useHasEntityChildren('syn1', TYPES, { enabled: false }),
        enabled: useHasEntityChildren('syn2', TYPES),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.enabled.isLoading).toBe(false))
    expect(result.current.disabled).toEqual({
      hasChildren: undefined,
      isLoading: false,
      error: null,
    })
    expect(requestedParentIds).toEqual(['syn2'])
  })
})
