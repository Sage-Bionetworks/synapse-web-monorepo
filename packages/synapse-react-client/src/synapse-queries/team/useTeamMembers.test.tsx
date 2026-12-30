import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { QueryClient } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http } from 'msw'
import {
  useAddMemberToTeam,
  useDeleteMembershipInvitation,
  useDeleteTeamMembership,
  useRequestToJoinTeam,
} from './useTeamMembers'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE
const STAGING_PORTAL = 'https://staging.synapse.org/'

/** Records the search parameters of each request to the path, then lets the default handler answer it */
function recordSearchParams(method: 'put' | 'post', path: string) {
  const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
  server.use(
    http[method](`${backendOrigin}${path}`, ({ request }) => {
      onRequest(new URL(request.url).searchParams)
      return undefined
    }),
  )
  return onRequest
}

function markQueriesValid(
  queryClient: QueryClient,
  queryKeys: readonly (readonly unknown[])[],
) {
  queryKeys.forEach(queryKey => queryClient.setQueryData(queryKey, {}))
}

describe('team membership email endpoints', () => {
  beforeEach(() => {
    // The repository stays the one the mock handlers serve; only the portal the emails link to changes
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: backendOrigin,
      PORTAL: STAGING_PORTAL,
    }
  })
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it("useAddMemberToTeam makes the team's emails link to this portal", async () => {
    const onRequest = recordSearchParams(
      'put',
      '/repo/v1/team/:teamId/member/:memberId',
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useAddMemberToTeam(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      teamId: mockTeamData.id,
      userId: String(MOCK_USER_ID),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const searchParams = onRequest.mock.lastCall![0]
    expect(searchParams.get('teamEndpoint')).toBe(`${STAGING_PORTAL}Team:`)
    expect(searchParams.get('notificationUnsubscribeEndpoint')).toBe(
      `${STAGING_PORTAL}SignedToken:`,
    )
  })

  it('useRequestToJoinTeam makes the request email link to this portal', async () => {
    const onRequest = recordSearchParams('post', '/repo/v1/membershipRequest')
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useRequestToJoinTeam({}), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      teamId: mockTeamData.id,
      userId: String(MOCK_USER_ID_2),
      message: 'Let me in',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const searchParams = onRequest.mock.lastCall![0]
    expect(searchParams.get('acceptRequestEndpoint')).toBe(
      `${STAGING_PORTAL}SignedToken:`,
    )
    expect(searchParams.get('notificationUnsubscribeEndpoint')).toBe(
      `${STAGING_PORTAL}SignedToken:`,
    )
  })
})

describe('useAddMemberToTeam', () => {
  it("invalidates the user's team lists, which the joined team is now in, and calls the caller's onSuccess", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const userTeamsQueryKey = keyFactory.getUserTeamsByNameQueryKey(
      String(MOCK_USER_ID),
    )
    queryClient.setQueryData(userTeamsQueryKey, { pages: [], pageParams: [] })
    const onSuccess = vi.fn()
    const variables = { teamId: mockTeamData.id, userId: String(MOCK_USER_ID) }

    const { result } = renderHook(() => useAddMemberToTeam({ onSuccess }), {
      wrapper: wrapperFn,
    })
    result.current.mutate(variables)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(userTeamsQueryKey)?.isInvalidated).toBe(
      true,
    )
    expect(onSuccess).toHaveBeenCalledWith(
      expect.anything(),
      variables,
      undefined,
      expect.anything(),
    )
  })

  it("invalidates the team's member count and open requests, since adding a user accepts their request", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const queryKeys = [
      keyFactory.getTeamMemberCountQueryKey(mockTeamData.id),
      keyFactory.getTeamOpenRequestsQueryKey(mockTeamData.id),
      keyFactory.getTeamOpenRequestCountQueryKey(mockTeamData.id),
      keyFactory.getOpenMembershipRequestCountQueryKey(),
    ]
    markQueriesValid(queryClient, queryKeys)

    const { result } = renderHook(() => useAddMemberToTeam(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      teamId: mockTeamData.id,
      userId: String(MOCK_USER_ID_2),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    queryKeys.forEach(queryKey =>
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true),
    )
  })
})

describe('useDeleteTeamMembership', () => {
  it("invalidates the team's members, count and ACL and the user's teams", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const queryKeys = [
      keyFactory.getTeamMembersInfiniteQueryKey(mockTeamData.id, {
        memberType: 'MEMBER',
      }),
      keyFactory.getTeamMemberCountQueryKey(mockTeamData.id),
      keyFactory.getUserTeamsQueryKey(String(MOCK_USER_ID_2)),
      // Synapse keeps a team's managers in its ACL
      keyFactory.getTeamAclQueryKey(mockTeamData.id),
    ]
    markQueriesValid(queryClient, queryKeys)
    const onSuccess = vi.fn()

    const { result } = renderHook(
      () => useDeleteTeamMembership({ onSuccess }),
      { wrapper: wrapperFn },
    )
    result.current.mutate({
      teamId: mockTeamData.id,
      userId: String(MOCK_USER_ID_2),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    queryKeys.forEach(queryKey =>
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true),
    )
    expect(onSuccess).toHaveBeenCalled()
  })
})

describe('useDeleteMembershipInvitation', () => {
  it("invalidates the team's open invitations", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const queryKey = keyFactory.getTeamOpenInvitationsQueryKey(mockTeamData.id)
    markQueriesValid(queryClient, [queryKey])

    const { result } = renderHook(() => useDeleteMembershipInvitation(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      membershipInvitation: {
        id: '8002',
        teamId: mockTeamData.id,
        inviteeEmail: 'invitee@example.com',
      },
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
  })
})
