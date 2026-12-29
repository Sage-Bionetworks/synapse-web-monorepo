import {
  getChallengeHandler,
  getNoChallengeHandler,
} from '@/mocks/msw/handlers/challengeHandlers'
import { MOCK_CHALLENGE_ID } from '@/mocks/challenge/mockChallenge'
import { server } from '@/mocks/msw/server'
import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useDeleteChallenge, useUpdateChallenge } from './useChallengeMutations'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = 'syn50'

describe('useDeleteChallenge', () => {
  it("leaves the project's challenge query without the deleted challenge", async () => {
    server.use(getChallengeHandler(REPO))
    const { result } = renderHook(
      () => ({
        challengeQuery: useGetEntityChallenge(PROJECT_ID),
        deleteChallenge: useDeleteChallenge(),
      }),
      { wrapper: createWrapper({ accessToken: 'token' }) },
    )
    await waitFor(() =>
      expect(result.current.challengeQuery.data?.id).toBe(MOCK_CHALLENGE_ID),
    )

    server.use(getNoChallengeHandler(REPO))
    await act(() =>
      result.current.deleteChallenge.mutateAsync({
        challengeId: MOCK_CHALLENGE_ID,
        projectId: PROJECT_ID,
      }),
    )

    await waitFor(() =>
      expect(result.current.challengeQuery.error?.status).toBe(404),
    )
    expect(result.current.challengeQuery.data).toBeUndefined()
  })
})

describe('useUpdateChallenge', () => {
  it("saves the new participant team and caches the saved challenge as the project's", async () => {
    server.use(getChallengeHandler(REPO))
    const requestBodies: unknown[] = []
    server.use(
      http.put(
        `${REPO}/repo/v1/challenge/:challengeId`,
        async ({ request, params }) => {
          const body = (await request.json()) as Record<string, unknown>
          requestBodies.push({ challengeId: params.challengeId, body })
          return HttpResponse.json({ ...body, etag: 'saved' })
        },
      ),
    )
    const { result } = renderHook(
      () => ({
        challengeQuery: useGetEntityChallenge(PROJECT_ID),
        updateChallenge: useUpdateChallenge(),
      }),
      { wrapper: createWrapper({ accessToken: 'token' }) },
    )
    await waitFor(() =>
      expect(result.current.challengeQuery.data?.id).toBe(MOCK_CHALLENGE_ID),
    )

    await act(() =>
      result.current.updateChallenge.mutateAsync({
        challenge: result.current.challengeQuery.data!,
        participantTeamId: '42',
      }),
    )

    expect(requestBodies).toHaveLength(1)
    expect(requestBodies[0]).toMatchObject({
      challengeId: MOCK_CHALLENGE_ID,
      body: {
        id: MOCK_CHALLENGE_ID,
        projectId: PROJECT_ID,
        participantTeamId: '42',
      },
    })
    await waitFor(() =>
      expect(result.current.challengeQuery.data).toMatchObject({
        participantTeamId: '42',
        etag: 'saved',
      }),
    )
  })
})
