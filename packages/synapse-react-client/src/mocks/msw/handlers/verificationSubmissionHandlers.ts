import {
  VERIFICATION_SUBMISSION,
  VERIFICATION_SUBMISSION_STATE,
} from '@/utils/APIConstants'
import {
  VerificationPagedResults,
  VerificationState,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { getPage, notFound } from '../util/mockResponses'
import { mockGovernanceState } from './governanceMockState'

/** The ACT's review of profile validation (verification) submissions */
export function getVerificationSubmissionHandlers(backendOrigin: string) {
  return [
    http.get(`${backendOrigin}${VERIFICATION_SUBMISSION}`, ({ request }) => {
      const searchParams = new URL(request.url).searchParams
      const state = searchParams.get('currentVerificationState')
      const verifiedUserId = searchParams.get('verifiedUserId')
      const matches = mockGovernanceState.verificationSubmissions.filter(
        submission =>
          (state == null || submission.stateHistory?.at(-1)?.state === state) &&
          (verifiedUserId == null || submission.createdBy === verifiedUserId),
      )
      const response: VerificationPagedResults = getPage(matches, searchParams)
      return HttpResponse.json(response)
    }),
    http.post<{ id: string }, VerificationState>(
      `${backendOrigin}${VERIFICATION_SUBMISSION_STATE(':id')}`,
      async ({ request, params }) => {
        const verificationState = await request.json()
        const submission = mockGovernanceState.verificationSubmissions.find(
          submission => submission.id === params.id,
        )
        if (!submission) {
          return notFound(
            `Mock Service worker could not find a verification submission with ID ${params.id}`,
          )
        }
        submission.stateHistory = [
          ...(submission.stateHistory ?? []),
          { ...verificationState, createdOn: new Date().toISOString() },
        ]
        return new HttpResponse(null, { status: 201 })
      },
    ),
  ]
}
