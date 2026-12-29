import { getUserTeamIdsHandler } from '@/mocks/msw/handlers/teamHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  mockTeamData,
  mockTeamData2,
  mockTeamData3,
  mockTeams,
} from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { useCreateTeam } from '@/synapse-queries/team/useTeam'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { IdList } from '@sage-bionetworks/synapse-client'
import { Team } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useGetUserTeamsByNameInfinite } from './useGetUserTeamIds'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const userId = String(MOCK_USER_ID)

function renderUserTeams() {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const hook = renderHook(
    () => ({
      userTeams: useGetUserTeamsByNameInfinite(userId),
      createTeam: useCreateTeam(),
    }),
    { wrapper: wrapperFn },
  )
  return { ...hook, queryClient }
}

function getTeamNames(pages: { teams: { name?: string }[] }[]) {
  return pages.flatMap(page => page.teams.map(team => team.name))
}

describe('useGetUserTeamsByNameInfinite', () => {
  it("asks for the user's team IDs by name, following the next page token", async () => {
    const onRequest =
      vi.fn<(userId: string, searchParams: URLSearchParams) => void>()
    server.use(
      getUserTeamIdsHandler(backendOrigin, {
        teamIds: [mockTeamData2.id, mockTeamData.id],
        pageSize: 1,
        onRequest,
      }),
    )
    const { result } = renderUserTeams()

    await waitFor(() => expect(result.current.userTeams.isSuccess).toBe(true))
    expect(result.current.userTeams.hasNextPage).toBe(true)
    act(() => {
      void result.current.userTeams.fetchNextPage()
    })
    await waitFor(() =>
      expect(result.current.userTeams.data!.pages).toHaveLength(2),
    )

    expect(getTeamNames(result.current.userTeams.data!.pages)).toEqual([
      mockTeamData2.name,
      mockTeamData.name,
    ])
    expect(result.current.userTeams.hasNextPage).toBe(false)
    expect(
      onRequest.mock.calls.map(([requestUserId, searchParams]) => ({
        userId: requestUserId,
        sort: searchParams.get('sort'),
        ascending: searchParams.get('ascending'),
        nextPageToken: searchParams.get('nextPageToken'),
      })),
    ).toEqual([
      { userId, sort: 'TEAM_NAME', ascending: 'true', nextPageToken: null },
      { userId, sort: 'TEAM_NAME', ascending: 'true', nextPageToken: '1' },
    ])
  })

  it('keeps the order of the IDs when the team list returns the teams in another order', async () => {
    const teamIdsByName = [mockTeamData3.id, mockTeamData.id, mockTeamData2.id]
    server.use(
      getUserTeamIdsHandler(backendOrigin, { teamIds: teamIdsByName }),
      http.post<never, IdList>(
        `${backendOrigin}/repo/v1/teamList`,
        async ({ request }) => {
          const { list = [] } = await request.json()
          const teams = list
            .toReversed()
            .map(id => mockTeams.find(team => team.id === String(id))!)
          return HttpResponse.json({ list: teams })
        },
      ),
    )
    const { result } = renderUserTeams()

    await waitFor(() => expect(result.current.userTeams.isSuccess).toBe(true))
    expect(
      result.current.userTeams.data!.pages[0].teams.map(team => team.id),
    ).toEqual(teamIdsByName)
  })

  it('caches each listed team for useGetTeam', async () => {
    server.use(
      getUserTeamIdsHandler(backendOrigin, { teamIds: [mockTeamData.id] }),
    )
    const { result, queryClient } = renderUserTeams()

    await waitFor(() => expect(result.current.userTeams.isSuccess).toBe(true))
    expect(
      queryClient.getQueryData<Team>(
        MOCK_CONTEXT_VALUE.keyFactory.getTeamQueryKey(mockTeamData.id),
      ),
    ).toEqual(mockTeamData)
  })

  it('refetches when the user creates a team', async () => {
    const { result } = renderUserTeams()

    await waitFor(() => expect(result.current.userTeams.isSuccess).toBe(true))
    expect(getTeamNames(result.current.userTeams.data!.pages)).toEqual([
      mockTeamData.name,
    ])
    await act(() =>
      result.current.createTeam.mutateAsync({
        name: 'A newly created team',
        canPublicJoin: false,
      }),
    )

    await waitFor(() =>
      expect(getTeamNames(result.current.userTeams.data!.pages)).toEqual([
        'A newly created team',
        mockTeamData.name,
      ]),
    )
  })
})
