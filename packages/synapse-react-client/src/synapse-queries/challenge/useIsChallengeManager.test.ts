import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useIsChallengeManager } from './useIsChallengeManager'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const PROJECT_ID = 'syn40'

function notFound() {
  return HttpResponse.json({ reason: 'Not found' }, { status: 404 })
}

function useBackend(options: {
  challenge: Promise<boolean>
  shareableEvaluationCount: number
  onEvaluationsRequest?: (url: URL) => void
}) {
  server.use(
    http.get(`${REPO}/entity/:id/challenge`, async ({ params }) =>
      (await options.challenge)
        ? HttpResponse.json({
            id: '7',
            projectId: params.id,
            participantTeamId: '8',
          })
        : notFound(),
    ),
    http.get(`${REPO}/entity/:id/evaluation`, ({ request }) => {
      options.onEvaluationsRequest?.(new URL(request.url))
      return HttpResponse.json({
        totalNumberOfResults: options.shareableEvaluationCount,
        results: Array.from(
          { length: options.shareableEvaluationCount },
          (_, i) => ({ id: String(i) }),
        ),
      })
    }),
  )
}

function renderIsChallengeManager(canEditProject: boolean) {
  return renderHook(() => useIsChallengeManager(PROJECT_ID, canEditProject), {
    wrapper: createWrapper(),
  }).result
}

describe('useIsChallengeManager', () => {
  it.each([
    [true, true],
    [false, false],
  ])(
    'with a challenge, a user who can edit the project (%s) manages it: %s',
    async (canEditProject, expected) => {
      useBackend({
        challenge: Promise.resolve(true),
        shareableEvaluationCount: 1,
      })
      const result = renderIsChallengeManager(canEditProject)
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      expect(result.current.isChallengeManager).toBe(expected)
    },
  )

  it.each([
    [0, false],
    [1, true],
  ])(
    'without a challenge, with %i evaluations the user can share, manages it: %s',
    async (shareableEvaluationCount, expected) => {
      const evaluationRequests: URL[] = []
      useBackend({
        challenge: Promise.resolve(false),
        shareableEvaluationCount,
        onEvaluationsRequest: url => evaluationRequests.push(url),
      })
      const result = renderIsChallengeManager(true)
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      expect(result.current.isChallengeManager).toBe(expected)
      expect(evaluationRequests).toHaveLength(1)
      expect(evaluationRequests[0].pathname).toBe(
        `/repo/v1/entity/${PROJECT_ID}/evaluation`,
      )
      expect(evaluationRequests[0].searchParams.get('accessType')).toBe(
        'CHANGE_PERMISSIONS',
      )
    },
  )

  it('requests shareable evaluations without waiting for the challenge, and is loading until the challenge settles', async () => {
    const challenge = Promise.withResolvers<boolean>()
    const evaluationsRequested = Promise.withResolvers<void>()
    useBackend({
      challenge: challenge.promise,
      shareableEvaluationCount: 1,
      onEvaluationsRequest: () => evaluationsRequested.resolve(),
    })
    const result = renderIsChallengeManager(false)
    await evaluationsRequested.promise
    expect(result.current).toEqual({
      isChallengeManager: false,
      isLoading: true,
    })

    challenge.resolve(false)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.isChallengeManager).toBe(true)
  })
})
