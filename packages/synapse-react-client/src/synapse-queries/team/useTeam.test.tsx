import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Team } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { TEAM_SEARCH_PAGE_SIZE, useSearchTeamsInfinite } from './useTeam'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE

function getTeamPage(count: number, offset: number): Team[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(offset + index),
    name: `Team ${offset + index}`,
  }))
}

describe('useSearchTeamsInfinite', () => {
  function serveTeams(totalTeams: number) {
    const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
    server.use(
      http.get(`${backendOrigin}/repo/v1/teams`, ({ request }) => {
        const searchParams = new URL(request.url).searchParams
        onRequest(searchParams)
        const offset = Number(searchParams.get('offset'))
        const limit = Number(searchParams.get('limit'))
        const count = Math.max(0, Math.min(limit, totalTeams - offset))
        return HttpResponse.json({
          results: getTeamPage(count, offset),
          totalNumberOfResults: totalTeams,
        })
      }),
    )
    return onRequest
  }

  it('starts at the given offset, searches for the fragment and pages until a short page', async () => {
    const onRequest = serveTeams(TEAM_SEARCH_PAGE_SIZE * 2 + 5)
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useSearchTeamsInfinite('alpha', TEAM_SEARCH_PAGE_SIZE),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const firstRequest = onRequest.mock.lastCall![0]
    expect(firstRequest.get('fragment')).toBe('alpha')
    expect(firstRequest.get('offset')).toBe(String(TEAM_SEARCH_PAGE_SIZE))
    expect(firstRequest.get('limit')).toBe(String(TEAM_SEARCH_PAGE_SIZE))
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(onRequest.mock.lastCall![0].get('offset')).toBe(
      String(TEAM_SEARCH_PAGE_SIZE * 2),
    )
    expect(result.current.data?.pages[1].results).toHaveLength(5)
    expect(result.current.hasNextPage).toBe(false)
  })

  it('sends no fragment for an empty search, and stops after a short first page', async () => {
    const onRequest = serveTeams(3)
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useSearchTeamsInfinite(''), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onRequest.mock.lastCall![0].has('fragment')).toBe(false)
    expect(onRequest.mock.lastCall![0].get('offset')).toBe('0')
    expect(result.current.hasNextPage).toBe(false)
  })

  it("fills each result's team query, so the results' icons need no team request", async () => {
    serveTeams(2)
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useSearchTeamsInfinite(''), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryData(keyFactory.getTeamQueryKey('1'))).toEqual({
      id: '1',
      name: 'Team 1',
    })
  })
})
