import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamAcl, mockTeamData, mockTeamData2 } from '@/mocks/team/mockTeam'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { AccessControlList, Team } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  TEAM_SEARCH_PAGE_SIZE,
  useDeleteTeam,
  useGetTeamAcl,
  useSearchTeamsInfinite,
  useUpdateTeam,
} from './useTeam'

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

describe('useGetTeamAcl', () => {
  it("fetches the team's access control list", async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useGetTeamAcl(mockTeamData.id), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.id).toBe(mockTeamAcl.id)
    // The generated client reads the ACL's lists as sets
    const resourceAccess = Array.from(
      result.current.data!.resourceAccess!,
      ({ principalId, accessType }) => ({
        principalId,
        accessType: Array.from(accessType!),
      }),
    )
    expect(resourceAccess).toEqual(mockTeamAcl.resourceAccess)
  })
})

describe('useUpdateTeam', () => {
  it("saves the ACL before the team, invalidates the team and calls the caller's onSuccess", async () => {
    const calls: string[] = []
    server.use(
      http.put(`${backendOrigin}/repo/v1/team/acl`, () => {
        calls.push('acl')
        return undefined
      }),
      http.put(`${backendOrigin}/repo/v1/team`, () => {
        calls.push('team')
        return undefined
      }),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const teamQueryKey = keyFactory.getTeamQueryKey(mockTeamData.id)
    const aclQueryKey = keyFactory.getTeamAclQueryKey(mockTeamData.id)
    queryClient.setQueryData(teamQueryKey, mockTeamData)
    queryClient.setQueryData(aclQueryKey, mockTeamAcl)
    const onSuccess = vi.fn()
    const team = { ...mockTeamData, description: 'New description' }
    const acl = mockTeamAcl as unknown as AccessControlList

    const { result } = renderHook(() => useUpdateTeam({ onSuccess }), {
      wrapper: wrapperFn,
    })
    result.current.mutate({ team, acl })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls).toEqual(['acl', 'team'])
    expect(result.current.data?.description).toBe('New description')
    expect(queryClient.getQueryState(teamQueryKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(aclQueryKey)?.isInvalidated).toBe(true)
    expect(onSuccess).toHaveBeenCalledWith(
      result.current.data,
      { team, acl },
      undefined,
      expect.anything(),
    )
  })

  it('saves only the team without an ACL', async () => {
    const onAclRequest = vi.fn()
    server.use(
      http.put(`${backendOrigin}/repo/v1/team/acl`, () => {
        onAclRequest()
        return undefined
      }),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useUpdateTeam(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({ team: { ...mockTeamData2, name: 'Renamed' } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onAclRequest).not.toHaveBeenCalled()
    expect(result.current.data?.name).toBe('Renamed')
  })

  it("refetches only the team itself, not the queries under the team's key", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const teamQueryKey = keyFactory.getTeamQueryKey(mockTeamData2.id)
    const membersQueryKey = keyFactory.getTeamMembersInfiniteQueryKey(
      mockTeamData2.id,
      { memberType: 'MEMBER' },
    )
    queryClient.setQueryData(teamQueryKey, mockTeamData2)
    queryClient.setQueryData(membersQueryKey, { pages: [], pageParams: [] })

    const { result } = renderHook(() => useUpdateTeam(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({ team: { ...mockTeamData2, name: 'Renamed' } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(teamQueryKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(membersQueryKey)?.isInvalidated).toBe(
      false,
    )
  })

  it('refreshes the saved ACL when saving the team then fails, and forwards onError and onSettled', async () => {
    server.use(
      http.put(`${backendOrigin}/repo/v1/team`, () =>
        HttpResponse.json(
          { reason: 'A team with this name already exists' },
          { status: 409 },
        ),
      ),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const aclQueryKey = keyFactory.getTeamAclQueryKey(mockTeamData.id)
    queryClient.setQueryData(aclQueryKey, mockTeamAcl)
    const onError = vi.fn()
    const onSettled = vi.fn()
    const variables = {
      team: mockTeamData,
      acl: mockTeamAcl as unknown as AccessControlList,
    }

    const { result } = renderHook(() => useUpdateTeam({ onError, onSettled }), {
      wrapper: wrapperFn,
    })
    result.current.mutate(variables)

    await waitFor(() => expect(onSettled).toHaveBeenCalled())
    expect(result.current.error?.status).toBe(409)
    expect(queryClient.getQueryState(aclQueryKey)?.isInvalidated).toBe(true)
    expect(onError).toHaveBeenCalledWith(
      result.current.error,
      variables,
      undefined,
      expect.anything(),
    )
    expect(onSettled).toHaveBeenCalledWith(
      undefined,
      result.current.error,
      variables,
      undefined,
      expect.anything(),
    )
  })
})

describe('useDeleteTeam', () => {
  it("deletes the team, drops its cached data and invalidates the user's teams", async () => {
    const onDelete = vi.fn<(teamId: string) => void>()
    server.use(
      http.delete(`${backendOrigin}/repo/v1/team/:teamId`, ({ params }) => {
        onDelete(params.teamId as string)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const teamQueryKey = keyFactory.getTeamQueryKey(mockTeamData.id)
    const userTeamsQueryKey = keyFactory.getAllUserTeamsQueryKey()
    queryClient.setQueryData(teamQueryKey, mockTeamData)
    queryClient.setQueryData(userTeamsQueryKey, [])
    const onSuccess = vi.fn()

    const { result } = renderHook(() => useDeleteTeam({ onSuccess }), {
      wrapper: wrapperFn,
    })
    result.current.mutate({ teamId: mockTeamData.id })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onDelete).toHaveBeenCalledWith(mockTeamData.id)
    expect(queryClient.getQueryState(teamQueryKey)).toBeUndefined()
    expect(queryClient.getQueryState(userTeamsQueryKey)?.isInvalidated).toBe(
      true,
    )
    expect(onSuccess).toHaveBeenCalled()
  })
})
