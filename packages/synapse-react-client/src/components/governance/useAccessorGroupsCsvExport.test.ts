import type { MockInstance } from 'vitest'
import { server } from '@/mocks/msw/server'
import { useListAccessorGroupsInfinite } from '@/synapse-queries/dataaccess/useActReview'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { USER_GROUP_HEADERS_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  AccessorGroup,
  AccessorGroupRequest,
} from '@sage-bionetworks/synapse-client'
import { act, renderHook, waitFor } from '@testing-library/react'
import { InfiniteQueryObserver } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { getAccessorGroupsCsv } from './getAccessorGroupsCsv'
import { useAccessorGroupsCsvExport } from './useAccessorGroupsCsvExport'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const GROUPS_URL = `${REPO_ORIGIN}/repo/v1/accessApproval/group`
const ALL_GROUPS_REQUEST: AccessorGroupRequest = {}

function renderExport(request = ALL_GROUPS_REQUEST) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const rendered = renderHook(
    ({ request }: { request: AccessorGroupRequest }) => {
      const groupsQuery = useListAccessorGroupsInfinite(request)
      return {
        groupsQuery,
        csvExport: useAccessorGroupsCsvExport(request, groupsQuery),
      }
    },
    { wrapper: wrapperFn, initialProps: { request } },
  )
  return { ...rendered, queryClient }
}

describe('useAccessorGroupsCsvExport', () => {
  let createObjectURL: MockInstance<typeof URL.createObjectURL>
  let revokeObjectURL: MockInstance<typeof URL.revokeObjectURL>

  beforeEach(() => {
    vi.restoreAllMocks()
    createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:accessors')
    revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined)
  })

  it('reports a page that fails to load and makes no file', async () => {
    server.use(
      http.post(GROUPS_URL, async ({ request }) => {
        const { nextPageToken } = (await request.json()) as {
          nextPageToken?: string
        }
        return nextPageToken
          ? HttpResponse.json({ reason: 'page failed' }, { status: 500 })
          : HttpResponse.json({
              results: [{ submitterId: '1', accessorIds: ['1'] }],
              nextPageToken: '2',
            })
      }),
    )
    const { result } = renderExport()
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())

    act(() => result.current.csvExport.exportCsv())

    await waitFor(() =>
      expect(result.current.csvExport.error?.message).toBe('page failed'),
    )
    expect(result.current.csvExport.csvUrl).toBeUndefined()
    expect(createObjectURL).not.toHaveBeenCalled()
  })

  it('asks for no users when the groups have none', async () => {
    const headerRequests = vi.fn()
    server.use(
      http.post(GROUPS_URL, () => HttpResponse.json({ results: [{}] })),
      http.get(`${REPO_ORIGIN}${USER_GROUP_HEADERS_BATCH}`, () => {
        headerRequests()
        return HttpResponse.json({ children: [] })
      }),
    )
    const { result } = renderExport()
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())

    act(() => result.current.csvExport.exportCsv())

    await waitFor(() =>
      expect(result.current.csvExport.csvUrl).toBe('blob:accessors'),
    )
    expect(headerRequests).not.toHaveBeenCalled()
  })

  it('joins a refetch in flight (as after a revoke), so the file lists the refetched groups', async () => {
    const revokedGroup: AccessorGroup = { submitterId: '1', accessorIds: ['1'] }
    const remainingGroup: AccessorGroup = {
      submitterId: '2',
      accessorIds: ['2'],
    }
    let isRevoked = false
    const refetchRequested = vi.fn()
    const { promise: refetchHeld, resolve: releaseRefetch } =
      Promise.withResolvers<void>()
    server.use(
      // One group per page, and page tokens are offsets: the revoke moves the remaining group to the first page
      http.post<never, AccessorGroupRequest>(
        GROUPS_URL,
        async ({ request }) => {
          const { nextPageToken } = await request.json()
          if (!isRevoked) {
            return HttpResponse.json(
              nextPageToken
                ? { results: [remainingGroup] }
                : { results: [revokedGroup], nextPageToken: '2' },
            )
          }
          if (nextPageToken) {
            return HttpResponse.json({ results: [] })
          }
          refetchRequested()
          await refetchHeld
          return HttpResponse.json({ results: [remainingGroup] })
        },
      ),
      http.get(`${REPO_ORIGIN}${USER_GROUP_HEADERS_BATCH}`, () =>
        HttpResponse.json({ children: [] }),
      ),
    )
    const fetchNextPage = vi.spyOn(
      InfiniteQueryObserver.prototype,
      'fetchNextPage',
    )
    const { result, queryClient } = renderExport()
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())
    isRevoked = true
    act(() => {
      void queryClient.invalidateQueries()
    })
    await waitFor(() => expect(refetchRequested).toHaveBeenCalled())

    act(() => result.current.csvExport.exportCsv())
    await waitFor(() => expect(fetchNextPage).toHaveBeenCalled())
    releaseRefetch()

    await waitFor(() =>
      expect(result.current.csvExport.csvUrl).toBe('blob:accessors'),
    )
    const csvFile = createObjectURL.mock.calls[0][0] as Blob
    expect(await csvFile.text()).toBe(
      getAccessorGroupsCsv([remainingGroup], new Map()),
    )
  })

  it('stops an export when the request changes: it loads none of the new request’s pages and makes no file', async () => {
    const filteredRequest: AccessorGroupRequest = { submitterId: '3' }
    const pageRequests: AccessorGroupRequest[] = []
    const { promise: secondPageHeld, resolve: releaseSecondPage } =
      Promise.withResolvers<void>()
    server.use(
      http.post<never, AccessorGroupRequest>(
        GROUPS_URL,
        async ({ request }) => {
          const body = await request.json()
          pageRequests.push(body)
          if (!body.nextPageToken) {
            return HttpResponse.json({
              results: [
                { submitterId: body.submitterId ?? '1', accessorIds: ['1'] },
              ],
              nextPageToken: '2',
            })
          }
          if (!body.submitterId) {
            await secondPageHeld
          }
          return HttpResponse.json({
            results: [
              { submitterId: body.submitterId ?? '1', accessorIds: ['2'] },
            ],
          })
        },
      ),
    )
    const { result, rerender, queryClient } = renderExport()
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())
    act(() => result.current.csvExport.exportCsv())
    await waitFor(() =>
      expect(pageRequests).toContainEqual({ nextPageToken: '2' }),
    )

    // As GWT's Back/Forward does: new filters reach the mounted page without its own controls
    rerender({ request: filteredRequest })
    await waitFor(() =>
      expect(result.current.groupsQuery.data?.pages).toHaveLength(1),
    )
    releaseSecondPage()

    await waitFor(() => expect(queryClient.isMutating()).toBe(0))
    expect(pageRequests).not.toContainEqual({
      ...filteredRequest,
      nextPageToken: '2',
    })
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(result.current.csvExport.isExporting).toBe(false)
    expect(result.current.csvExport.error).toBeNull()
  })

  it('offers no file for another request, even one loaded at the same time', async () => {
    // Both lists load at the same instant, so only the request tells the file apart
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01'))
    const filteredRequest: AccessorGroupRequest = { submitterId: '3' }
    server.use(
      http.post(GROUPS_URL, () =>
        HttpResponse.json({ results: [{ submitterId: '1', accessorIds: [] }] }),
      ),
    )
    const { result, rerender } = renderExport(filteredRequest)
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())
    rerender({ request: ALL_GROUPS_REQUEST })
    await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())
    act(() => result.current.csvExport.exportCsv())
    await waitFor(() =>
      expect(result.current.csvExport.csvUrl).toBe('blob:accessors'),
    )

    rerender({ request: filteredRequest })

    expect(result.current.groupsQuery.data).toBeDefined()
    expect(result.current.csvExport.csvUrl).toBeUndefined()
    await waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:accessors'),
    )
  })

  it.each(['clear', 'unmount'] as const)(
    'makes no file after %s while it looks up the user names',
    async cancelBy => {
      const headerRequested = vi.fn()
      const { promise: headersHeld, resolve: releaseHeaders } =
        Promise.withResolvers<void>()
      server.use(
        http.post(GROUPS_URL, () =>
          HttpResponse.json({
            results: [{ submitterId: '1', accessorIds: ['1'] }],
          }),
        ),
        http.get(`${REPO_ORIGIN}${USER_GROUP_HEADERS_BATCH}`, async () => {
          headerRequested()
          await headersHeld
          return HttpResponse.json({
            children: [{ ownerId: '1', userName: 'one', isIndividual: true }],
          })
        }),
      )
      const { result, unmount, queryClient } = renderExport()
      await waitFor(() => expect(result.current.groupsQuery.data).toBeDefined())
      act(() => result.current.csvExport.exportCsv())
      await waitFor(() => expect(headerRequested).toHaveBeenCalled())
      const cancel = {
        clear: () => result.current.csvExport.clear(),
        unmount,
      }[cancelBy]

      act(cancel)
      releaseHeaders()

      await waitFor(() => expect(queryClient.isMutating()).toBe(0))
      expect(createObjectURL).not.toHaveBeenCalled()
    },
  )
})
