import { server } from '@/mocks/msw/server'
import { mockTeamData2 } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID_2, MOCK_USER_ID_3 } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TeamMember } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  TEAM_MEMBERS_PAGE_SIZE,
  useGetTeamMembersInfinite,
} from './useTeamMembersInfinite'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

describe('useGetTeamMembersInfinite', () => {
  it('fetches members of the type matching the fragment, a full page at a time until a short page', async () => {
    const totalMembers = TEAM_MEMBERS_PAGE_SIZE + 2
    const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
    server.use(
      http.get(
        `${backendOrigin}/repo/v1/teamMembers/:teamId`,
        ({ request }) => {
          const searchParams = new URL(request.url).searchParams
          onRequest(searchParams)
          const offset = Number(searchParams.get('offset'))
          const count = Math.min(TEAM_MEMBERS_PAGE_SIZE, totalMembers - offset)
          const results: TeamMember[] = Array.from(
            { length: count },
            (_, index) => ({
              teamId: mockTeamData2.id,
              isAdmin: false,
              member: { ownerId: String(offset + index), isIndividual: true },
            }),
          )
          return HttpResponse.json({ results, totalNumberOfResults: -1 })
        },
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () =>
        useGetTeamMembersInfinite(mockTeamData2.id, {
          memberType: 'MEMBER',
          fragment: 'al',
        }),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const firstRequest = onRequest.mock.lastCall![0]
    expect(firstRequest.get('memberType')).toBe('MEMBER')
    expect(firstRequest.get('fragment')).toBe('al')
    expect(firstRequest.get('offset')).toBe('0')
    expect(firstRequest.get('limit')).toBe(String(TEAM_MEMBERS_PAGE_SIZE))
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(onRequest.mock.lastCall![0].get('offset')).toBe(
      String(TEAM_MEMBERS_PAGE_SIZE),
    )
    expect(result.current.hasNextPage).toBe(false)
  })

  it('serves the mock team members of each type by default', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result: admins } = renderHook(
      () =>
        useGetTeamMembersInfinite(mockTeamData2.id, { memberType: 'ADMIN' }),
      { wrapper: wrapperFn },
    )
    const { result: members } = renderHook(
      () =>
        useGetTeamMembersInfinite(mockTeamData2.id, { memberType: 'MEMBER' }),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(admins.current.isSuccess).toBe(true))
    await waitFor(() => expect(members.current.isSuccess).toBe(true))
    expect(
      admins.current.data?.pages[0].results?.map(m => m.member?.ownerId),
    ).toEqual([String(MOCK_USER_ID_2)])
    expect(
      members.current.data?.pages[0].results?.map(m => m.member?.ownerId),
    ).toEqual([String(MOCK_USER_ID_3)])
    expect(admins.current.hasNextPage).toBe(false)
  })
})
