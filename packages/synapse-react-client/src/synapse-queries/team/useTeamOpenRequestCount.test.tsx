import { server } from '@/mocks/msw/server'
import { mockTeamData, mockTeamOpenRequests } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useGetOpenMembershipRequestCount,
  useGetTeamOpenRequestCount,
} from './useTeamOpenRequestCount'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

describe('useGetTeamOpenRequestCount', () => {
  it("counts the team's open requests from a page of one", async () => {
    const onRequest = vi.fn<(searchParams: URLSearchParams) => void>()
    server.use(
      http.get(
        `${backendOrigin}/repo/v1/team/:teamId/openRequest`,
        ({ request }) => {
          onRequest(new URL(request.url).searchParams)
          return undefined
        },
      ),
    )
    const { result } = renderHook(
      () => useGetTeamOpenRequestCount(mockTeamData.id),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBe(mockTeamOpenRequests.length)
    const searchParams = onRequest.mock.lastCall![0]
    expect(searchParams.get('offset')).toBe('0')
    expect(searchParams.get('limit')).toBe('1')
  })

  it("fails when the caller can't read the team's requests", async () => {
    const onRequest = vi.fn()
    server.use(
      http.get(`${backendOrigin}/repo/v1/team/:teamId/openRequest`, () => {
        onRequest()
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: 'Only team administrators may read its requests',
          },
          { status: 403 },
        )
      }),
    )
    const { result } = renderHook(
      () => useGetTeamOpenRequestCount(mockTeamData.id),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.status).toBe(403)
    expect(onRequest).toHaveBeenCalledTimes(1)
  })
})

describe('useGetOpenMembershipRequestCount', () => {
  it("counts the open requests to the user's managed teams", async () => {
    const { result } = renderHook(() => useGetOpenMembershipRequestCount(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBe(mockTeamOpenRequests.length)
  })

  it('counts none when Synapse omits the count', async () => {
    server.use(
      http.get(
        `${backendOrigin}/repo/v1/membershipRequest/openRequestCount`,
        () => HttpResponse.json({}),
      ),
    )
    const { result } = renderHook(() => useGetOpenMembershipRequestCount(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBe(0)
  })
})
