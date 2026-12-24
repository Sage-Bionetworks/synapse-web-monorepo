import { getAccessTypeFromPermissionLevel } from '@/utils/PermissionLevelToAccessType'
import {
  AccessControlList,
  ResourceAccess,
  UserEvaluationPermissions,
} from '@sage-bionetworks/synapse-client'
import { Evaluation } from '@sage-bionetworks/synapse-types'
import { times } from 'lodash-es'
import { generateEvaluation } from '../faker/generateEvaluation'
import { MOCK_USER_ID } from '../user/mock_user_profile'

export const MOCK_EVALUATION_ID = '9614712'
export const MOCK_EVALUATION_ETAG = 'a2b871cb-faa4-471a-8c23-b917c77fecb2'
export const MOCK_EVALUATION_NAME = 'My mock evaluation queue name'
export const MOCK_EVALUATION_DESCRIPTION = 'Description for mock eval queue'
export const MOCK_EVALUATION_OWNER_ID = '1131050'
export const MOCK_EVALUATION_CREATED_ON = '2021-03-02T22:16:14.552Z'
export const MOCK_EVALUATION_CONTENT_SOURCE = 'syn5585645'
export const MOCK_EVALUATION_SUBMISSION_INSTRUCTIONS =
  'Mock submission instructions'
export const MOCK_EVALUATION_RECEIPT_MESSAGE = 'Mock thanks for submitting'

export const mockEvaluationQueue: Evaluation = {
  id: MOCK_EVALUATION_ID,
  etag: MOCK_EVALUATION_ETAG,
  name: MOCK_EVALUATION_NAME,
  description: MOCK_EVALUATION_DESCRIPTION,
  ownerId: MOCK_EVALUATION_OWNER_ID,
  createdOn: MOCK_EVALUATION_CREATED_ON,
  contentSource: MOCK_EVALUATION_CONTENT_SOURCE,
  submissionInstructionsMessage: MOCK_EVALUATION_SUBMISSION_INSTRUCTIONS,
  submissionReceiptMessage: MOCK_EVALUATION_RECEIPT_MESSAGE,
}

export const mockEvaluations: Evaluation[] = [mockEvaluationQueue]

/** Queues with different names, such as those in a submission view's scope */
export const mockNamedEvaluationQueues: Evaluation[] = [
  { ...mockEvaluationQueue, id: '9614001', name: 'Round 1 queue' },
  { ...mockEvaluationQueue, id: '9614002', name: 'Round 2 queue' },
]

export const generatedEvaulations: Evaluation[] = times(10, () =>
  generateEvaluation(),
)

export const sevenGeneratedEvaulations: Evaluation[] = times(7, () =>
  generateEvaluation(),
)

/** The caller administers the queue */
export const mockAdministratorEvaluationPermissions: UserEvaluationPermissions =
  {
    canView: true,
    canSubmit: true,
    canEdit: true,
    canDelete: true,
    canChangePermissions: true,
    canParticipate: true,
    canPublicRead: false,
    canViewPrivateSubmissionStatusAnnotations: true,
    canEditSubmissionStatuses: true,
    canDeleteSubmissions: true,
    ownerPrincipalId: Number(MOCK_EVALUATION_OWNER_ID),
  }

/** The queue's owner administers it and the mock user may submit to it */
export function getMockEvaluationAcl(evaluationId: string): AccessControlList {
  return {
    id: evaluationId,
    etag: 'b2c4a6e8-1111-4222-8333-944455556666',
    resourceAccess: new Set<ResourceAccess>([
      {
        principalId: Number(MOCK_EVALUATION_OWNER_ID),
        accessType: new Set(
          getAccessTypeFromPermissionLevel('CAN_ADMINISTER_EVALUATION'),
        ),
      },
      {
        principalId: MOCK_USER_ID,
        accessType: new Set(
          getAccessTypeFromPermissionLevel('CAN_SUBMIT_EVALUATION'),
        ),
      },
    ]),
  }
}
