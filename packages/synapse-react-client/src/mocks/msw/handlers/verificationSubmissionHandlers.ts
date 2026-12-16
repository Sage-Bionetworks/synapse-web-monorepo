import { VERIFICATION_SUBMISSION } from '@/utils/APIConstants'
import { VerificationPagedResults } from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { getPage } from '../util/mockResponses'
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
  ]
}
