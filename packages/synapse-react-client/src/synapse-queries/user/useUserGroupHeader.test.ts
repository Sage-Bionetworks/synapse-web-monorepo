import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  USER_GROUP_HEADERS,
  USER_GROUP_HEADERS_BATCH,
} from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TypeFilter } from '@sage-bionetworks/synapse-client'
import {
  UserGroupHeader,
  UserGroupHeaderResponsePage,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  USER_GROUP_HEADER_SEARCH_PAGE_SIZE,
  USER_GROUP_HEADERS_BATCH_SIZE,
  useGetUserGroupHeaders,
  useSearchUserGroupHeadersInfinite,
} from './useUserGroupHeader'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const keyFactory = new KeyFactory(MOCK_ACCESS_TOKEN)

function getHeader(ownerId: string): UserGroupHeader {
  return { ownerId, userName: `user${ownerId}`, isIndividual: true }
}

/** Serves a header for every requested ID and records the IDs of each request */
function serveHeaders() {
  const requestedIdLists: string[][] = []
  server.use(
    http.get(`${REPO}${USER_GROUP_HEADERS_BATCH}`, ({ request }) => {
      const ids = new URL(request.url).searchParams.get('ids')!.split(',')
      requestedIdLists.push(ids)
      const responsePage: UserGroupHeaderResponsePage = {
        children: ids.map(getHeader),
      }
      return HttpResponse.json(responsePage)
    }),
  )
  return requestedIdLists
}

describe('useGetUserGroupHeaders', () => {
  it('requests the IDs in batches of at most the batch size and returns every header in order', async () => {
    const requestedIdLists = serveHeaders()
    const principalIds = Array.from(
      { length: 2 * USER_GROUP_HEADERS_BATCH_SIZE + 1 },
      (_, index) => String(1000 + index),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useGetUserGroupHeaders(principalIds), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(principalIds.map(getHeader))
    expect(
      requestedIdLists.map(ids => ids.length).toSorted((a, b) => b - a),
    ).toEqual([USER_GROUP_HEADERS_BATCH_SIZE, USER_GROUP_HEADERS_BATCH_SIZE, 1])
    expect(requestedIdLists.flat().toSorted()).toEqual(principalIds)
    expect(
      queryClient.getQueryData(
        keyFactory.getUserGroupHeaderQueryKey(principalIds.at(-1)!),
      ),
    ).toEqual(getHeader(principalIds.at(-1)!))
  })
})

describe('useSearchUserGroupHeadersInfinite', () => {
  /** Serves the pages of headers holding `pageLengths` headers in turn, then empty pages, and records each request */
  function servePages(pageLengths: number[]) {
    const requests: URLSearchParams[] = []
    server.use(
      http.get(`${REPO}${USER_GROUP_HEADERS}`, ({ request }) => {
        const searchParams = new URL(request.url).searchParams
        const count = pageLengths[requests.length] ?? 0
        requests.push(searchParams)
        const offset = Number(searchParams.get('offset'))
        const responsePage: UserGroupHeaderResponsePage = {
          children: Array.from({ length: count }, (_, index) =>
            getHeader(String(offset + index)),
          ),
        }
        return HttpResponse.json(responsePage)
      }),
    )
    return requests
  }

  it('starts at the given offset, searches for the prefix and pages until an empty page', async () => {
    const requests = servePages([USER_GROUP_HEADER_SEARCH_PAGE_SIZE, 5])
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () =>
        useSearchUserGroupHeadersInfinite(
          'ali',
          TypeFilter.USERS_ONLY,
          USER_GROUP_HEADER_SEARCH_PAGE_SIZE,
        ),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(requests).toHaveLength(1)
    expect(requests[0].get('prefix')).toBe('ali')
    expect(requests[0].get('typeFilter')).toBe(TypeFilter.USERS_ONLY)
    expect(requests[0].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE),
    )
    expect(requests[0].get('limit')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE),
    )
    expect(result.current.data?.pages[0].children).toHaveLength(
      USER_GROUP_HEADER_SEARCH_PAGE_SIZE,
    )
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(requests[1].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE * 2),
    )
    expect(result.current.data?.pages[1].children).toHaveLength(5)
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(3))
    expect(requests[2].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE * 3),
    )
    expect(result.current.hasNextPage).toBe(false)
  })

  it('has a next page after a short page, which the backend returns before later results', async () => {
    const requests = servePages([USER_GROUP_HEADER_SEARCH_PAGE_SIZE - 1, 2])
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useSearchUserGroupHeadersInfinite('a', TypeFilter.USERS_ONLY),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.pages[0].children).toHaveLength(
      USER_GROUP_HEADER_SEARCH_PAGE_SIZE - 1,
    )
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(requests[1].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE),
    )
    expect(result.current.data?.pages[1].children).toHaveLength(2)
  })

  it('sends no prefix for an empty search, and stops after an empty first page', async () => {
    const requests = servePages([])
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useSearchUserGroupHeadersInfinite('', TypeFilter.USERS_ONLY),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(requests[0].has('prefix')).toBe(false)
    expect(requests[0].get('offset')).toBe('0')
    expect(result.current.data?.pages[0].children).toHaveLength(0)
    expect(result.current.hasNextPage).toBe(false)
  })

  it('has a next page after a full page', async () => {
    servePages([USER_GROUP_HEADER_SEARCH_PAGE_SIZE])
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useSearchUserGroupHeadersInfinite('a', TypeFilter.USERS_ONLY),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(true)
  })
})
