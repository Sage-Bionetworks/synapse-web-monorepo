import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData, mockTeamOpenRequests } from '@/mocks/team/mockTeam'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useDeleteMembershipRequest,
  useGetTeamOpenRequests,
  TEAM_OPEN_REQUESTS_LIMIT,
} from './useTeamRequestsAndInvitations'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE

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
