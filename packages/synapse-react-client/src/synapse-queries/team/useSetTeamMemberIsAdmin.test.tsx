import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData2 } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID_3 } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useGetTeamMembersInfinite } from './useTeamMembersInfinite'
import { useSetTeamMemberIsAdmin } from './useSetTeamMemberIsAdmin'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE
const PERMISSION_PATH = `${backendOrigin}/repo/v1/team/:teamId/member/:memberId/permission`

describe('useSetTeamMemberIsAdmin', () => {
  it.each([true, false])(
    'sets isAdmin=%s on the member and invalidates the member lists and the ACL',
    async isAdmin => {
      const onRequest = vi.fn<(url: URL) => void>()
      server.use(
        http.put(PERMISSION_PATH, ({ request }) => {
          onRequest(new URL(request.url))
          return new HttpResponse(null, { status: 200 })
        }),
      )
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      const membersQueryKey = keyFactory.getTeamMembersInfiniteQueryKey(
        mockTeamData2.id,
        { memberType: 'ADMIN' },
      )
      const aclQueryKey = keyFactory.getTeamAclQueryKey(mockTeamData2.id)
      queryClient.setQueryData(membersQueryKey, { pages: [], pageParams: [] })
      queryClient.setQueryData(aclQueryKey, {})
      const onSuccess = vi.fn()

      const { result } = renderHook(
        () => useSetTeamMemberIsAdmin({ onSuccess }),
        { wrapper: wrapperFn },
      )
      const variables = {
        teamId: mockTeamData2.id,
        principalId: String(MOCK_USER_ID_3),
        isAdmin,
      }
      result.current.mutate(variables)

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      const url = onRequest.mock.lastCall![0]
      expect(url.pathname).toBe(
        `/repo/v1/team/${mockTeamData2.id}/member/${MOCK_USER_ID_3}/permission`,
      )
      expect(url.searchParams.get('isAdmin')).toBe(String(isAdmin))
      expect(queryClient.getQueryState(membersQueryKey)?.isInvalidated).toBe(
        true,
      )
      // Synapse keeps a team's managers in its ACL
      expect(queryClient.getQueryState(aclQueryKey)?.isInvalidated).toBe(true)
      expect(onSuccess).toHaveBeenCalledWith(
        undefined,
        variables,
        undefined,
        expect.anything(),
      )
    },
  )

  it('makes the member a manager in the mock team, so the member lists change', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result: setIsAdmin } = renderHook(() => useSetTeamMemberIsAdmin(), {
      wrapper: wrapperFn,
    })
    const { result: admins } = renderHook(
      () =>
        useGetTeamMembersInfinite(mockTeamData2.id, { memberType: 'ADMIN' }),
      { wrapper: wrapperFn },
    )
    await waitFor(() => expect(admins.current.isSuccess).toBe(true))
    expect(admins.current.data?.pages[0].results).toHaveLength(1)

    setIsAdmin.current.mutate({
      teamId: mockTeamData2.id,
      principalId: String(MOCK_USER_ID_3),
      isAdmin: true,
    })

    await waitFor(() =>
      expect(admins.current.data?.pages[0].results).toHaveLength(2),
    )
  })

  // Relies on the test above having run first: the mock state it changed is restored after each test
  it('starts from the mock fixtures again in the next test', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result: admins } = renderHook(
      () =>
        useGetTeamMembersInfinite(mockTeamData2.id, { memberType: 'ADMIN' }),
      { wrapper: wrapperFn },
    )
    await waitFor(() => expect(admins.current.isSuccess).toBe(true))
    expect(admins.current.data?.pages[0].results).toHaveLength(1)
  })

  it('sends the session', async () => {
    const onRequest = vi.fn<(authorization: string | null) => void>()
    server.use(
      http.put(PERMISSION_PATH, ({ request }) => {
        onRequest(request.headers.get('Authorization'))
        return new HttpResponse(null, { status: 200 })
      }),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useSetTeamMemberIsAdmin(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      teamId: mockTeamData2.id,
      principalId: String(MOCK_USER_ID_3),
      isAdmin: true,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onRequest).toHaveBeenCalledWith(
      `Bearer ${MOCK_CONTEXT_VALUE.accessToken}`,
    )
  })

  it('fails with the error the server returns', async () => {
    server.use(
      http.put(PERMISSION_PATH, () =>
        HttpResponse.json(
          { reason: 'Only a team manager may do this' },
          { status: 403 },
        ),
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useSetTeamMemberIsAdmin(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      teamId: mockTeamData2.id,
      principalId: String(MOCK_USER_ID_3),
      isAdmin: true,
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.status).toBe(403)
    expect(result.current.error?.reason).toBe('Only a team manager may do this')
  })
})
