import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData2 } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { JoinTeamSignedToken } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useJoinTeamWithSignedToken } from './useJoinTeamWithSignedToken'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const { keyFactory } = MOCK_CONTEXT_VALUE
const AR_PATH = `${backendOrigin}/repo/v1/team/:teamId/accessRequirement`
const JOIN_PATH = `${backendOrigin}/repo/v1/teamMember`

const TOKEN: JoinTeamSignedToken = {
  concreteType: 'org.sagebionetworks.repo.model.JoinTeamSignedToken',
  teamId: mockTeamData2.id,
  memberId: String(MOCK_USER_ID),
  userId: String(MOCK_USER_ID),
  hmac: 'mock-hmac',
}

type RecordedRequest = { url: URL; authorization: string | null }

/** Serves the team's access requirements and the join, rejecting (401) any request that sends a session */
function serveRejectingSessions(accessRequirementCount = 0) {
  const arRequests: RecordedRequest[] = []
  const joinRequests: RecordedRequest[] = []
  const reject = () =>
    HttpResponse.json({ reason: 'Session expired' }, { status: 401 })
  server.use(
    http.get(AR_PATH, ({ request }) => {
      const authorization = request.headers.get('Authorization')
      arRequests.push({ url: new URL(request.url), authorization })
      if (authorization) return reject()
      return HttpResponse.json({
        results: Array.from({ length: accessRequirementCount }, (_, i) => ({
          id: i + 1,
        })),
        totalNumberOfResults: accessRequirementCount,
      })
    }),
    http.put(JOIN_PATH, ({ request }) => {
      const authorization = request.headers.get('Authorization')
      joinRequests.push({ url: new URL(request.url), authorization })
      if (authorization) return reject()
      return HttpResponse.json({ message: 'Joined the team' })
    }),
  )
  return { arRequests, joinRequests }
}

describe('useJoinTeamWithSignedToken', () => {
  it('joins with the session, sending the email endpoints, and refreshes the membership queries', async () => {
    const onJoin = vi.fn<(url: URL) => void>()
    server.use(
      http.get(AR_PATH, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
      http.put(JOIN_PATH, ({ request }) => {
        onJoin(new URL(request.url))
        return undefined
      }),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const statusQueryKey = keyFactory.getMembershipStatusQueryKey(
      TOKEN.teamId!,
      TOKEN.memberId,
    )
    queryClient.setQueryData(statusQueryKey, {})
    const onSuccess = vi.fn()

    const { result } = renderHook(
      () => useJoinTeamWithSignedToken({ onSuccess }),
      { wrapper: wrapperFn },
    )
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({
      joined: {
        message: `User ${MOCK_USER_ID} has been added to team ${TOKEN.teamId}.`,
      },
    })
    const joinUrl = onJoin.mock.lastCall![0]
    expect(joinUrl.searchParams.get('teamEndpoint')).toMatch(/Team:$/)
    expect(joinUrl.searchParams.get('notificationUnsubscribeEndpoint')).toMatch(
      /SignedToken:$/,
    )
    expect(queryClient.getQueryState(statusQueryKey)?.isInvalidated).toBe(true)
    expect(onSuccess).toHaveBeenCalledWith(
      result.current.data,
      TOKEN,
      undefined,
      expect.anything(),
    )
  })

  it('retries the lookup and the join once without the session when Synapse rejects the session', async () => {
    const { arRequests, joinRequests } = serveRejectingSessions()
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useJoinTeamWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({
      joined: { message: 'Joined the team' },
    })
    expect(arRequests.map(r => r.authorization !== null)).toEqual([true, false])
    expect(joinRequests.map(r => r.authorization !== null)).toEqual([false])
  })

  it('does not join a team with access requirements', async () => {
    const { arRequests, joinRequests } = serveRejectingSessions(2)
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useJoinTeamWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ needsRequirements: true })
    expect(arRequests.at(-1)!.url.pathname).toBe(
      `/repo/v1/team/${TOKEN.teamId}/accessRequirement`,
    )
    expect(joinRequests).toHaveLength(0)
  })

  it('encodes the team ID from the token in the request path', async () => {
    const { arRequests } = serveRejectingSessions(1)
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useJoinTeamWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate({ ...TOKEN, teamId: '../../entity/syn1?' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(arRequests.at(-1)?.url.pathname).toBe(
      `/repo/v1/team/..%2F..%2Fentity%2Fsyn1%3F/accessRequirement`,
    )
  })

  it('fails without retrying for errors other than a rejected session', async () => {
    const onJoin = vi.fn()
    server.use(
      http.get(AR_PATH, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
      http.put(JOIN_PATH, () => {
        onJoin()
        return HttpResponse.json(
          { reason: 'The token has expired' },
          { status: 403 },
        )
      }),
    )
    const { wrapperFn } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useJoinTeamWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.reason).toBe('The token has expired')
    expect(onJoin).toHaveBeenCalledTimes(1)
  })
})
