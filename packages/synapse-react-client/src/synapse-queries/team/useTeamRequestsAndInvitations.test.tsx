import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData, mockTeamOpenRequests } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { MembershipInvitation } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  TEAM_INVITATIONS_PAGE_SIZE,
  useCreateMembershipInvitation,
  useDeleteMembershipRequest,
  useGetTeamOpenInvitationsInfinite,
  useGetTeamOpenRequests,
  TEAM_OPEN_REQUESTS_LIMIT,
  useResendMembershipInvitation,
} from './useTeamRequestsAndInvitations'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE
const STAGING_PORTAL = 'https://staging.synapse.org/'

describe('useGetTeamOpenRequests', () => {
  it(`reads one page of up to ${TEAM_OPEN_REQUESTS_LIMIT} of the team's open requests`, async () => {
    const totalRequests = TEAM_OPEN_REQUESTS_LIMIT + 5
    const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
    server.use(
      http.get(
        `${backendOrigin}/repo/v1/team/:teamId/openRequest`,
        ({ request }) => {
          const searchParams = new URL(request.url).searchParams
          onRequest(searchParams)
          const offset = Number(searchParams.get('offset'))
          const limit = Number(searchParams.get('limit'))
          const count = Math.max(0, Math.min(limit, totalRequests - offset))
          return HttpResponse.json({
            results: Array.from({ length: count }, (_, index) => ({
              id: String(offset + index),
              teamId: mockTeamData.id,
            })),
            totalNumberOfResults: totalRequests,
          })
        },
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetTeamOpenRequests(mockTeamData.id),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(TEAM_OPEN_REQUESTS_LIMIT)
    expect(onRequest).toHaveBeenCalledTimes(1)
    expect(onRequest.mock.lastCall![0].get('offset')).toBe('0')
    expect(onRequest.mock.lastCall![0].get('limit')).toBe(
      String(TEAM_OPEN_REQUESTS_LIMIT),
    )
  })
})

describe('useDeleteMembershipRequest', () => {
  it("deletes the request and invalidates the team's requests and counts", async () => {
    const onDelete = vi.fn<(requestId: string) => void>()
    server.use(
      http.delete(
        `${backendOrigin}/repo/v1/membershipRequest/:requestId`,
        ({ params }) => {
          onDelete(params.requestId as string)
          return new HttpResponse(null, { status: 204 })
        },
      ),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const queryKeys = [
      keyFactory.getTeamOpenRequestsQueryKey(mockTeamData.id),
      keyFactory.getTeamOpenRequestCountQueryKey(mockTeamData.id),
      keyFactory.getOpenMembershipRequestCountQueryKey(),
    ]
    queryKeys.forEach(queryKey => queryClient.setQueryData(queryKey, {}))
    const onSuccess = vi.fn()
    const membershipRequest = mockTeamOpenRequests[0]

    const { result } = renderHook(
      () => useDeleteMembershipRequest({ onSuccess }),
      { wrapper: wrapperFn },
    )
    result.current.mutate({ membershipRequest })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onDelete).toHaveBeenCalledWith(membershipRequest.id)
    queryKeys.forEach(queryKey =>
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true),
    )
    expect(onSuccess).toHaveBeenCalledWith(
      undefined,
      { membershipRequest },
      undefined,
      expect.anything(),
    )
  })
})

describe('useGetTeamOpenInvitationsInfinite', () => {
  it('pages by the invitation page size until a short page', async () => {
    const totalInvitations = TEAM_INVITATIONS_PAGE_SIZE + 1
    const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
    server.use(
      http.get(
        `${backendOrigin}/repo/v1/team/:teamId/openInvitation`,
        ({ request }) => {
          const searchParams = new URL(request.url).searchParams
          onRequest(searchParams)
          const offset = Number(searchParams.get('offset'))
          const count = Math.min(
            TEAM_INVITATIONS_PAGE_SIZE,
            totalInvitations - offset,
          )
          return HttpResponse.json({
            results: Array.from({ length: count }, (_, index) => ({
              id: String(offset + index),
              teamId: mockTeamData.id,
            })),
            totalNumberOfResults: totalInvitations,
          })
        },
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetTeamOpenInvitationsInfinite(mockTeamData.id),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onRequest.mock.lastCall![0].get('limit')).toBe(
      String(TEAM_INVITATIONS_PAGE_SIZE),
    )
    expect(result.current.hasNextPage).toBe(true)

    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(onRequest.mock.lastCall![0].get('offset')).toBe(
      String(TEAM_INVITATIONS_PAGE_SIZE),
    )
    expect(result.current.hasNextPage).toBe(false)
  })

  it("serves the mock team's invitations by default", async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetTeamOpenInvitationsInfinite(mockTeamData.id),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const invitations = result.current.data!.pages[0].results!
    expect(invitations.map(invitation => invitation.teamId)).toEqual([
      mockTeamData.id,
      mockTeamData.id,
    ])
  })
})

describe('membership invitation emails', () => {
  beforeEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: backendOrigin,
      PORTAL: STAGING_PORTAL,
    }
  })
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  function recordInvitationRequests() {
    const onCreate =
      vi.fn<
        (searchParams: URLSearchParams, body: MembershipInvitation) => void
      >()
    const onDelete = vi.fn<(invitationId: string) => void>()
    server.use(
      http.post<never, MembershipInvitation>(
        `${backendOrigin}/repo/v1/membershipInvitation`,
        async ({ request }) => {
          const body = await request.json()
          onCreate(new URL(request.url).searchParams, body)
          return HttpResponse.json(
            { ...body, id: 'new-invitation', createdOn: 'now' },
            { status: 201 },
          )
        },
      ),
      http.delete(
        `${backendOrigin}/repo/v1/membershipInvitation/:invitationId`,
        ({ params }) => {
          onDelete(params.invitationId as string)
          return new HttpResponse(null, { status: 204 })
        },
      ),
    )
    return { onCreate, onDelete }
  }

  function expectLinksToPortal(searchParams: URLSearchParams) {
    expect(searchParams.get('acceptInvitationEndpoint')).toBe(
      `${STAGING_PORTAL}SignedToken:`,
    )
    expect(searchParams.get('notificationUnsubscribeEndpoint')).toBe(
      `${STAGING_PORTAL}SignedToken:`,
    )
  }

  it("useCreateMembershipInvitation invites with this portal's links and invalidates the team's invitations", async () => {
    const { onCreate } = recordInvitationRequests()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const invitationsQueryKey = keyFactory.getTeamOpenInvitationsQueryKey(
      mockTeamData.id,
    )
    queryClient.setQueryData(invitationsQueryKey, { pages: [], pageParams: [] })
    const invitation: MembershipInvitation = {
      teamId: mockTeamData.id,
      inviteeEmail: 'someone@example.com',
      message: 'Join us',
    }

    const { result } = renderHook(() => useCreateMembershipInvitation(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(invitation)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [searchParams, body] = onCreate.mock.lastCall!
    expectLinksToPortal(searchParams)
    expect(body).toEqual(invitation)
    expect(result.current.data?.id).toBe('new-invitation')
    expect(queryClient.getQueryState(invitationsQueryKey)?.isInvalidated).toBe(
      true,
    )
  })

  it('useResendMembershipInvitation creates a copy without the email of a user invitation, then deletes the original', async () => {
    const { onCreate, onDelete } = recordInvitationRequests()
    const { wrapperFn } = createWrapperAndQueryClient()
    const original: MembershipInvitation = {
      id: '8001',
      teamId: mockTeamData.id,
      inviteeId: String(MOCK_USER_ID_2),
      inviteeEmail: 'another-test-user@sagebase.org',
      message: 'Please join Mock Team',
      createdBy: String(MOCK_USER_ID),
      createdOn: '2024-02-01T21:11:59.000Z',
    }
    const onSuccess = vi.fn()

    const { result } = renderHook(
      () => useResendMembershipInvitation({ onSuccess }),
      { wrapper: wrapperFn },
    )
    result.current.mutate({ membershipInvitation: original })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [searchParams, body] = onCreate.mock.lastCall!
    expectLinksToPortal(searchParams)
    expect(body).toEqual({
      teamId: mockTeamData.id,
      inviteeId: String(MOCK_USER_ID_2),
      message: 'Please join Mock Team',
    })
    expect(onDelete).toHaveBeenCalledWith('8001')
    expect(result.current.data?.id).toBe('new-invitation')
    expect(onSuccess).toHaveBeenCalled()
  })

  it('useResendMembershipInvitation keeps the email of an email invitation', async () => {
    const { onCreate } = recordInvitationRequests()
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useResendMembershipInvitation(), {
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
    expect(onCreate.mock.lastCall![1]).toEqual({
      teamId: mockTeamData.id,
      inviteeEmail: 'invitee@example.com',
    })
  })

  it('useResendMembershipInvitation keeps the original when the copy fails', async () => {
    const { onDelete } = recordInvitationRequests()
    server.use(
      http.post(`${backendOrigin}/repo/v1/membershipInvitation`, () =>
        HttpResponse.json({ reason: 'Invalid invitation' }, { status: 400 }),
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useResendMembershipInvitation(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({
      membershipInvitation: { id: '8002', teamId: mockTeamData.id },
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(onDelete).not.toHaveBeenCalled()
  })
})
