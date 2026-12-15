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
import { useDeleteChallenge } from './useChallengeMutations'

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
