import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useSubmitToEvaluation } from './useEvaluationSubmission'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_ID = 'syn123'
const EVALUATION_ID = '9614112'

/** Serves the submitted entity and records the query of each submission */
function recordSubmissions() {
  const submissionQueries: URLSearchParams[] = []
  server.use(
    http.get(`${backendOrigin}/repo/v1/entity/:id`, () =>
      HttpResponse.json({
        id: ENTITY_ID,
        etag: 'entity-etag',
        versionNumber: 2,
        concreteType: 'org.sagebionetworks.repo.model.FileEntity',
      }),
    ),
    http.post<never, Record<string, unknown>>(
      `${backendOrigin}/repo/v1/evaluation/submission`,
      async ({ request }) => {
        submissionQueries.push(new URL(request.url).searchParams)
        return HttpResponse.json({ ...(await request.json()), id: '1' })
      },
    ),
  )
  return submissionQueries
}

async function submit() {
  const { result } = renderHook(() => useSubmitToEvaluation(), {
    wrapper: createWrapper(),
  })
  result.current.mutate({
    submission: { entityId: ENTITY_ID, evaluationId: EVALUATION_ID },
  })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
}

describe('useSubmitToEvaluation email links', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it('are absolute when the portal is the current origin', async () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: backendOrigin,
      PORTAL: '/',
    }
    const submissionQueries = recordSubmissions()

    await submit()

    const query = submissionQueries[0]
    expect(query.get('challengeEndpoint')).toBe(
      `${window.location.origin}/Synapse:`,
    )
    expect(query.get('notificationUnsubscribeEndpoint')).toBe(
      `${window.location.origin}/SignedToken:`,
    )
  })

  it('link to www.synapse.org when no stack is set on a site outside synapse.org', async () => {
    const submissionQueries = recordSubmissions()

    await submit()

    const query = submissionQueries[0]
    expect(query.get('challengeEndpoint')).toBe(
      'https://www.synapse.org/Synapse:',
    )
    expect(query.get('notificationUnsubscribeEndpoint')).toBe(
      'https://www.synapse.org/SignedToken:',
    )
  })
})
