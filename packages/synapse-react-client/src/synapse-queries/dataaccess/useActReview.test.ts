import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockOpenSubmissions } from '@/mocks/dataaccess/mockActReview'
import { mockSubmissions } from '@/mocks/dataaccess/MockSubmission'
import { server } from '@/mocks/msw/server'
import { useUpdateDataAccessSubmissionState } from '@/synapse-queries/dataaccess/useDataAccessSubmission'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  SubmissionPageRequestFilterByEnum,
  SubmissionPageRequestOrderByEnum,
} from '@sage-bionetworks/synapse-client'
import { SubmissionState } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http } from 'msw'
import {
  useGetAccessRequirementSubmissionsInfinite,
  useGetOpenSubmissionsInfinite,
} from './useActReview'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const AR_ID = String(mockManagedACTAccessRequirement.id)

describe('useGetAccessRequirementSubmissionsInfinite', () => {
  it("posts the filters to the AR's submissions and refreshes after a state change", async () => {
    const requests: unknown[] = []
    server.use(
      http.post(
        `${REPO}/repo/v1/accessRequirement/:requirementId/submissions`,
        async ({ request, params }) => {
          requests.push({
            requirementId: params.requirementId,
            body: await request.clone().json(),
          })
        },
      ),
    )
    const request = {
      accessRequirementId: AR_ID,
      filterBy: SubmissionPageRequestFilterByEnum.SUBMITTED,
      orderBy: SubmissionPageRequestOrderByEnum.CREATED_ON,
      isAscending: false,
    }
    const { result } = renderHook(
      () => ({
        submissions: useGetAccessRequirementSubmissionsInfinite(request),
        updateState: useUpdateDataAccessSubmissionState(),
      }),
      { wrapper: createWrapper() },
    )

    const submittedIds = mockSubmissions
      .filter(
        submission =>
          submission.accessRequirementId === AR_ID &&
          submission.state === SubmissionState.SUBMITTED,
      )
      .map(submission => submission.id)
    await waitFor(() =>
      expect(
        result.current.submissions.data?.pages[0].results?.map(
          submission => submission.id,
        ),
      ).toEqual(expect.arrayContaining(submittedIds)),
    )
    expect(result.current.submissions.data!.pages[0].results).toHaveLength(
      submittedIds.length,
    )
    expect(requests).toEqual([{ requirementId: AR_ID, body: request }])
    const [submission] = result.current.submissions.data!.pages[0].results!

    await act(() =>
      result.current.updateState.mutateAsync({
        submissionId: submission.id!,
        newState: SubmissionState.APPROVED,
      }),
    )

    await waitFor(() =>
      expect(result.current.submissions.data?.pages[0].results).toHaveLength(
        submittedIds.length - 1,
      ),
    )
  })
})

describe('useGetOpenSubmissionsInfinite', () => {
  it('fetches the open submissions', async () => {
    const { result } = renderHook(() => useGetOpenSubmissionsInfinite(), {
      wrapper: createWrapper(),
    })

    await waitFor(() =>
      expect(result.current.data?.pages[0].openSubmissionList).toEqual(
        mockOpenSubmissions,
      ),
    )
  })
})
