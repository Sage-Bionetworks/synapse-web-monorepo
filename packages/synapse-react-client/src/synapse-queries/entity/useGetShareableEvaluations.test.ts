import { mockEvaluationQueue } from '@/mocks/entity/mockEvaluationQueue'
import { getEntityEvaluationsHandler } from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import { useIsChallengeManager } from '@/synapse-queries/challenge/useIsChallengeManager'
import {
  SHAREABLE_EVALUATIONS_PAGE_LIMIT,
  useGetShareableEvaluations,
} from '@/synapse-queries/entity/useGetShareableEvaluations'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = mockEvaluationQueue.contentSource!

const queues = Array.from(
  { length: SHAREABLE_EVALUATIONS_PAGE_LIMIT + 2 },
  (_, i) => ({ ...mockEvaluationQueue, id: String(i) }),
)
const unsharedQueue = { ...mockEvaluationQueue, id: 'unshared' }
const otherProjectQueue = {
  ...mockEvaluationQueue,
  id: 'other',
  contentSource: 'syn1',
}

describe('useGetShareableEvaluations', () => {
  beforeEach(() => {
    server.use(
      getNoChallengeHandler(REPO),
      getEntityEvaluationsHandler(
        REPO,
        [...queues, unsharedQueue, otherProjectQueue],
        [...queues, otherProjectQueue].map(({ id }) => id),
      ),
    )
  })

  it("returns every page of the project's queues whose permissions the user can change", async () => {
    const { result } = renderHook(
      () => useGetShareableEvaluations(PROJECT_ID),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map(({ id }) => id)).toEqual(
      queues.map(({ id }) => id),
    )
  })

  it("is not served the challenge manager check's single-queue probe", async () => {
    const { result } = renderHook(
      () => ({
        manager: useIsChallengeManager(PROJECT_ID, true),
        shareable: useGetShareableEvaluations(PROJECT_ID),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => {
      expect(result.current.manager.isChallengeManager).toBe(true)
      expect(result.current.shareable.data).toHaveLength(queues.length)
    })
  })
})
