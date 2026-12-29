import {
  mockOpenSubmissions,
  MOCK_SUBMISSION_THREAD_ID,
} from '@/mocks/dataaccess/mockActReview'
import { mockSubmittedSubmission } from '@/mocks/dataaccess/MockSubmission'
import {
  ACCESS_REQUIREMENT_BY_ID,
  DATA_ACCESS_SUBMISSION,
  DATA_ACCESS_SUBMISSION_BY_ID,
} from '@/utils/APIConstants'
import {
  DataaccessSubmission,
  DataaccessSubmissionStateEnum,
  OpenSubmissionPage,
  SubmissionPage,
  SubmissionPageRequest,
  SubmissionPageRequestOrderByEnum,
  SubmissionStateChangeRequest,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { notFound } from '../util/mockResponses'
import { mockGovernanceState } from './governanceMockState'

function getSubmissionTime(
  submission: DataaccessSubmission,
  orderBy: SubmissionPageRequest['orderBy'],
) {
  return Date.parse(
    (orderBy === SubmissionPageRequestOrderByEnum.MODIFIED_ON
      ? submission.modifiedOn
      : submission.submittedOn) ?? '',
  )
}

function findSubmission(submissionId: string) {
  return mockGovernanceState.submissions.find(
    submission => submission.id === submissionId,
  )
}

function submissionNotFound(submissionId: string) {
  return notFound(
    `Mock Service worker could not find a submission with ID ${submissionId}`,
  )
}

/** The ACT's review of data access submissions: list, look up and change their state */
export function getDataAccessSubmissionReviewHandlers(backendOrigin: string) {
  return [
    http.post<{ requirementId: string }, SubmissionPageRequest>(
      `${backendOrigin}${ACCESS_REQUIREMENT_BY_ID(':requirementId')}/submissions`,
      async ({ request, params }) => {
        const { filterBy, accessorId, orderBy, isAscending } =
          await request.json()
        const results = mockGovernanceState.submissions
          .filter(
            submission =>
              submission.accessRequirementId === params.requirementId &&
              (filterBy == null || submission.state === filterBy) &&
              (accessorId == null ||
                submission.accessorChanges?.some(
                  change => change.userId === accessorId,
                )),
          )
          .toSorted(
            (a, b) =>
              (getSubmissionTime(a, orderBy) - getSubmissionTime(b, orderBy)) *
              (isAscending === false ? -1 : 1),
          )
        const response: SubmissionPage = { results }
        return HttpResponse.json(response)
      },
    ),
    // Registered before `dataAccessSubmission/:submissionId`, which would also match it
    http.get(
      `${backendOrigin}${DATA_ACCESS_SUBMISSION}/openSubmissions`,
      () => {
        const response: OpenSubmissionPage = {
          openSubmissionList: mockOpenSubmissions,
        }
        return HttpResponse.json(response)
      },
    ),
    http.get<{ threadId: string }>(
      `${backendOrigin}${DATA_ACCESS_SUBMISSION}/thread/:threadId`,
      ({ params }) => {
        if (params.threadId !== MOCK_SUBMISSION_THREAD_ID) {
          return notFound(
            `Mock Service worker has no submission for thread ${params.threadId}`,
          )
        }
        return HttpResponse.json(findSubmission(mockSubmittedSubmission.id))
      },
    ),
    http.get<{ submissionId: string }>(
      `${backendOrigin}${DATA_ACCESS_SUBMISSION_BY_ID(':submissionId')}`,
      ({ params }) => {
        const submission = findSubmission(params.submissionId)
        return submission
          ? HttpResponse.json(submission)
          : submissionNotFound(params.submissionId)
      },
    ),
    http.put<{ submissionId: string }, SubmissionStateChangeRequest>(
      `${backendOrigin}${DATA_ACCESS_SUBMISSION_BY_ID(':submissionId')}`,
      async ({ request, params }) => {
        const { newState, rejectedReason } = await request.json()
        const submission = findSubmission(params.submissionId)
        if (!submission) {
          return submissionNotFound(params.submissionId)
        }
        submission.state = newState
        submission.rejectedReason = rejectedReason
        submission.modifiedOn = new Date().toISOString()
        return HttpResponse.json(submission)
      },
    ),
    http.put<{ submissionId: string }>(
      `${backendOrigin}${DATA_ACCESS_SUBMISSION_BY_ID(':submissionId')}/cancellation`,
      ({ params }) => {
        const submission = findSubmission(params.submissionId)
        if (!submission) {
          return submissionNotFound(params.submissionId)
        }
        submission.state = DataaccessSubmissionStateEnum.CANCELLED
        submission.modifiedOn = new Date().toISOString()
        return HttpResponse.json(submission)
      },
    ),
  ]
}
