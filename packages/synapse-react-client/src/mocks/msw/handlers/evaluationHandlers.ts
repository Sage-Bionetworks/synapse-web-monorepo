import { EVALUATION, EVALUATION_BY_ID } from '@/utils/APIConstants'
import type {
  ModelSubmission,
  TeamSubmissionEligibility,
} from '@sage-bionetworks/synapse-client'
import { Evaluation, PaginatedResults } from '@sage-bionetworks/synapse-types'
import { http, HttpResponse } from 'msw'
import { mockEvaluations } from '../../entity/mockEvaluationQueue'
import { MOCK_USER_ID } from '../../user/mock_user_profile'
import { SynapseApiResponse } from '../handlers'

export const MOCK_SUBMISSION_ID = '9876543'
export const MOCK_ELIGIBILITY_STATE_HASH = 1357

export function getAvailableEvaluationsHandler(backendOrigin: string) {
  return http.get(`${backendOrigin}/repo/v1/evaluation/available`, () => {
    const response: SynapseApiResponse<PaginatedResults<Evaluation>> = {
      results: mockEvaluations,
      totalNumberOfResults: mockEvaluations.length,
    }
    return HttpResponse.json(response, { status: 200 })
  })
}

/**
 * Serves `GET /evaluation` from `evaluations`: only the queues its `evaluationIds` name, when it names any, and the
 * request's `limit` of them from its `offset`
 */
export function getEvaluationsHandler(
  backendOrigin: string,
  evaluations: Evaluation[] = mockEvaluations,
) {
  return http.get(`${backendOrigin}${EVALUATION}`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const ids = params.get('evaluationIds')?.split(',')
    const matching = ids
      ? evaluations.filter(evaluation => ids.includes(evaluation.id!))
      : evaluations
    const offset = Number(params.get('offset') ?? 0)
    const limit = Number(params.get('limit') ?? matching.length)
    const response: SynapseApiResponse<PaginatedResults<Evaluation>> = {
      results: matching.slice(offset, offset + limit),
      totalNumberOfResults: matching.length,
    }
    return HttpResponse.json(response, { status: 200 })
  })
}

/** The team and the mock user are eligible */
export function getTeamSubmissionEligibilityHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/evaluation/:evalId/team/:id/submissionEligibility`,
    ({ params }) => {
      const response: SynapseApiResponse<TeamSubmissionEligibility> = {
        teamId: params.id as string,
        evaluationId: params.evalId as string,
        teamEligibility: {
          isEligible: true,
          isRegistered: true,
          isQuotaFilled: false,
        },
        membersEligibility: [
          {
            principalId: MOCK_USER_ID,
            isEligible: true,
            isRegistered: true,
            isQuotaFilled: false,
            hasConflictingSubmission: false,
          },
        ],
        eligibilityStateHash: MOCK_ELIGIBILITY_STATE_HASH,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export function getCreateSubmissionHandler(backendOrigin: string) {
  return http.post<never, ModelSubmission>(
    `${backendOrigin}/repo/v1/evaluation/submission`,
    async ({ request }) => {
      const requestBody = await request.json()
      const response: SynapseApiResponse<ModelSubmission> = {
        ...requestBody,
        id: MOCK_SUBMISSION_ID,
        createdOn: '2026-01-01T00:00:00.000Z',
      }
      return HttpResponse.json(response, { status: 201 })
    },
  )
}

export function getEvaluationHandlers(backendOrigin: string) {
  return [
    // Before "Get by ID", which would otherwise match "available" as an ID
    getAvailableEvaluationsHandler(backendOrigin),
    getTeamSubmissionEligibilityHandler(backendOrigin),
    getCreateSubmissionHandler(backendOrigin),
    /**
     * Get by ID
     */
    http.get(
      `${backendOrigin}${EVALUATION_BY_ID(':evaluationId')}`,
      ({ params }) => {
        let status = 404
        let response: SynapseApiResponse<Evaluation> = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `Mock Service worker could not find a mock evaluation queue with ID ${params.evaluationId}`,
        }

        const match = mockEvaluations.find(
          evaluation => evaluation.id === params.entityId,
        )
        if (match) {
          response = match
          status = 200
        }
        return HttpResponse.json(response, { status })
      },
    ),

    getEvaluationsHandler(backendOrigin),
  ]
}
