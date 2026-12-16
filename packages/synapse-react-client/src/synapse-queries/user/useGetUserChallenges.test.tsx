import { mockUserChallenges } from '@/mocks/challenge/mockUserChallenges'
import { mockProjects, mockProjectsEntityData } from '@/mocks/entity'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { getUserChallengesHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityHeadersHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Challenge } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http } from 'msw'
import {
  USER_CHALLENGES_PAGE_SIZE,
  useGetUserChallengesInfinite,
} from './useGetUserChallenges'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const userId = '3345678'

function mockChallenges(count: number): Challenge[] {
  return Array.from({ length: count }, (_, index) => ({
    ...mockUserChallenges[0],
    id: String(9000 + index),
  }))
}

/** Records each `GET /challenge` request's query before the handler under test serves it */
function recordChallengeRequests() {
  const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
  server.use(
    http.get(`${backendOrigin}/repo/v1/challenge`, ({ request }) => {
      onRequest(new URL(request.url).searchParams)
      return undefined
    }),
  )
  return onRequest
}

describe('useGetUserChallengesInfinite', () => {
  it("joins each challenge with its project's header", async () => {
    const { result } = renderHook(() => useGetUserChallengesInfinite(userId), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [page] = result.current.data!.pages
    expect(page.results.map(({ challenge }) => challenge)).toEqual(
      mockUserChallenges.slice(0, USER_CHALLENGES_PAGE_SIZE),
    )
    expect(page.results.map(({ projectHeader }) => projectHeader.name)).toEqual(
      mockProjects
        .slice(0, USER_CHALLENGES_PAGE_SIZE)
        .map(project => project.name),
    )
  })

  it("pairs each challenge with its own project's header, as the caller, leaving out a project the caller can't read", async () => {
    const challenges = mockUserChallenges.slice(0, 3)
    const [firstHeader, , thirdHeader] = mockProjectsEntityData
      .slice(0, 3)
      .map(project => project.entityHeader!)
    const onHeadersRequest = vi.fn<(authorization: string | null) => void>()
    // The first matching handler in a server.use call serves first, so the recorder falls through to the headers
    server.use(
      http.post(`${backendOrigin}/repo/v1/entity/header`, ({ request }) => {
        onHeadersRequest(request.headers.get('Authorization'))
        return undefined
      }),
      getUserChallengesHandler(backendOrigin, challenges),
      getEntityHeadersHandler(backendOrigin, [firstHeader, thirdHeader]),
    )
    const { result } = renderHook(() => useGetUserChallengesInfinite(userId), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(
      result.current.data!.pages[0].results.map(
        ({ challenge, projectHeader }) => [challenge.id, projectHeader.name],
      ),
    ).toEqual([
      [challenges[0].id, firstHeader.name],
      [challenges[2].id, thirdHeader.name],
    ])
    expect(onHeadersRequest).toHaveBeenCalledWith(
      `Bearer ${MOCK_CONTEXT_VALUE.accessToken}`,
    )
  })

  it('requests pages of the page size, for the participant, until a page is short', async () => {
    server.use(
      getUserChallengesHandler(
        backendOrigin,
        mockChallenges(USER_CHALLENGES_PAGE_SIZE + 1),
      ),
    )
    const onRequest = recordChallengeRequests()
    const { result } = renderHook(() => useGetUserChallengesInfinite(userId), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].results).toHaveLength(
      USER_CHALLENGES_PAGE_SIZE,
    )
    expect(result.current.hasNextPage).toBe(true)

    act(() => {
      void result.current.fetchNextPage()
    })
    await waitFor(() => expect(result.current.data!.pages).toHaveLength(2))

    expect(result.current.data!.pages[1].results).toHaveLength(1)
    expect(result.current.hasNextPage).toBe(false)
    expect(
      onRequest.mock.calls.map(([searchParams]) => ({
        participantId: searchParams.get('participantId'),
        offset: searchParams.get('offset'),
        limit: searchParams.get('limit'),
      })),
    ).toEqual([
      {
        participantId: userId,
        offset: '0',
        limit: String(USER_CHALLENGES_PAGE_SIZE),
      },
      {
        participantId: userId,
        offset: String(USER_CHALLENGES_PAGE_SIZE),
        limit: String(USER_CHALLENGES_PAGE_SIZE),
      },
    ])
  })

  it.each([
    { headersShown: 'all but one', hiddenIndexes: [1] },
    {
      headersShown: 'none',
      hiddenIndexes: Array.from(
        { length: USER_CHALLENGES_PAGE_SIZE },
        (_, index) => index,
      ),
    },
  ])(
    'pages on from a full page whose projects show $headersShown',
    async ({ hiddenIndexes }) => {
      const challenges = mockUserChallenges.slice(
        0,
        USER_CHALLENGES_PAGE_SIZE + 1,
      )
      expect(challenges).toHaveLength(USER_CHALLENGES_PAGE_SIZE + 1)
      const readableHeaders = mockProjectsEntityData
        .slice(0, USER_CHALLENGES_PAGE_SIZE + 1)
        .filter((_, index) => !hiddenIndexes.includes(index))
        .map(project => project.entityHeader!)
      server.use(
        getUserChallengesHandler(backendOrigin, challenges),
        getEntityHeadersHandler(backendOrigin, readableHeaders),
      )
      const onRequest = recordChallengeRequests()
      const { result } = renderHook(
        () => useGetUserChallengesInfinite(userId),
        { wrapper: createWrapper() },
      )

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data!.pages[0].results).toHaveLength(
        USER_CHALLENGES_PAGE_SIZE - hiddenIndexes.length,
      )
      expect(result.current.hasNextPage).toBe(true)

      act(() => {
        void result.current.fetchNextPage()
      })
      await waitFor(() => expect(result.current.data!.pages).toHaveLength(2))

      expect(onRequest.mock.lastCall![0].get('offset')).toBe(
        String(USER_CHALLENGES_PAGE_SIZE),
      )
      expect(result.current.data!.pages[1].results).toHaveLength(1)
      expect(result.current.hasNextPage).toBe(false)
    },
  )

  it('has no next page after a short first page', async () => {
    server.use(getUserChallengesHandler(backendOrigin, mockChallenges(1)))
    const { result } = renderHook(() => useGetUserChallengesInfinite(userId), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(false)
  })
})
