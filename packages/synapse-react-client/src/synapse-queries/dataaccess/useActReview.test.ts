import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  MOCK_ACCESSOR_GROUPS_PAGE_SIZE,
  mockAccessorGroups,
  mockOpenSubmissions,
} from '@/mocks/dataaccess/mockActReview'
import { mockSubmissions } from '@/mocks/dataaccess/MockSubmission'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { useUpdateDataAccessSubmissionState } from '@/synapse-queries/dataaccess/useDataAccessSubmission'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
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
import { http, HttpResponse } from 'msw'
import {
  useGetAccessApprovalNotifications,
  useGetAccessRequirementSubmissionsInfinite,
  useGetOpenSubmissionsInfinite,
  useListAccessorGroupsInfinite,
  useRevokeAccessorGroup,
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

describe('useListAccessorGroupsInfinite', () => {
  it('posts the filters with the next page token for later pages', async () => {
    const requestBodies: unknown[] = []
    server.use(
      http.post(`${REPO}/repo/v1/accessApproval/group`, async ({ request }) => {
        requestBodies.push(await request.clone().json())
      }),
    )
    const { result } = renderHook(() => useListAccessorGroupsInfinite({}), {
      wrapper: createWrapper(),
    })

    await waitFor(() =>
      expect(result.current.data?.pages[0].results).toHaveLength(
        MOCK_ACCESSOR_GROUPS_PAGE_SIZE,
      ),
    )
    expect(result.current.hasNextPage).toBe(true)

    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.data!.pages.flatMap(page => page.results)).toEqual(
      mockAccessorGroups,
    )
    expect(requestBodies).toEqual([
      {},
      { nextPageToken: String(MOCK_ACCESSOR_GROUPS_PAGE_SIZE) },
    ])
  })
})

describe('useRevokeAccessorGroup', () => {
  it('revokes the group, refreshes the groups and approval searches, then calls onSuccess', async () => {
    const requestBodies: unknown[] = []
    server.use(
      http.put(
        `${REPO}/repo/v1/accessApproval/group/revoke`,
        async ({ request }) => {
          requestBodies.push(await request.clone().json())
        },
      ),
    )
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keyFactory = new KeyFactory(MOCK_ACCESS_TOKEN)
    const approvalsSearchKey = keyFactory.searchAccessApprovalsQueryKey({
      accessorId: String(MOCK_USER_ID),
    })
    const approvalInfoKey = keyFactory.getAccessApprovalInfoQueryKey(
      String(MOCK_USER_ID),
      [AR_ID],
    )
    queryClient.setQueryData(approvalsSearchKey, {})
    queryClient.setQueryData(approvalInfoKey, {})
    const groupsRequest = { accessRequirementId: AR_ID }
    const { result } = renderHook(
      () => ({
        groups: useListAccessorGroupsInfinite(groupsRequest),
        revoke: useRevokeAccessorGroup({ onSuccess }),
      }),
      { wrapper: wrapperFn },
    )
    await waitFor(() =>
      expect(result.current.groups.data?.pages[0].results).toHaveLength(2),
    )
    const revokeRequest = {
      accessRequirementId: AR_ID,
      submitterId: String(MOCK_USER_ID),
    }

    await act(() => result.current.revoke.mutateAsync(revokeRequest))

    expect(requestBodies).toEqual([revokeRequest])
    await waitFor(() =>
      expect(result.current.groups.data?.pages[0].results).toEqual([
        mockAccessorGroups[1],
      ]),
    )
    expect(queryClient.getQueryState(approvalsSearchKey)?.isInvalidated).toBe(
      true,
    )
    expect(queryClient.getQueryState(approvalInfoKey)?.isInvalidated).toBe(true)
    expect(onSuccess).toHaveBeenCalledWith(
      undefined,
      revokeRequest,
      undefined,
      expect.anything(),
    )
  })

  it('returns the server error without calling onSuccess', async () => {
    const reason = 'Only ACT members may revoke access'
    server.use(
      http.put(`${REPO}/repo/v1/accessApproval/group/revoke`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const onSuccess = vi.fn()
    const { result } = renderHook(() => useRevokeAccessorGroup({ onSuccess }), {
      wrapper: createWrapper(),
    })

    await act(() =>
      result.current
        .mutateAsync({
          accessRequirementId: AR_ID,
          submitterId: String(MOCK_USER_ID),
        })
        .catch(() => undefined),
    )

    await waitFor(() => expect(result.current.error?.reason).toBe(reason))
    expect(onSuccess).not.toHaveBeenCalled()
  })
})

describe('useUpdateDataAccessSubmissionState', () => {
  it("refreshes the accessor groups and approval info, since an approval grants the submission's accessors access", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keyFactory = new KeyFactory(MOCK_ACCESS_TOKEN)
    const groupsKey = keyFactory.getAccessorGroupsQueryKey({
      accessRequirementId: AR_ID,
    })
    const approvalInfoKey = keyFactory.getAccessApprovalInfoQueryKey(
      String(MOCK_USER_ID),
      [AR_ID],
    )
    queryClient.setQueryData(groupsKey, {})
    queryClient.setQueryData(approvalInfoKey, {})
    const { result } = renderHook(() => useUpdateDataAccessSubmissionState(), {
      wrapper: wrapperFn,
    })

    await act(() =>
      result.current.mutateAsync({
        submissionId: mockSubmissions[0].id,
        newState: SubmissionState.APPROVED,
      }),
    )

    expect(queryClient.getQueryState(groupsKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(approvalInfoKey)?.isInvalidated).toBe(true)
  })
})

describe('useGetAccessApprovalNotifications', () => {
  it("posts the request and returns the recipients' notifications", async () => {
    const requestBodies: unknown[] = []
    server.use(
      http.post(
        `${REPO}/repo/v1/accessApproval/notifications`,
        async ({ request }) => {
          requestBodies.push(await request.clone().json())
        },
      ),
    )
    const request = {
      requirementId: mockManagedACTAccessRequirement.id,
      recipientIds: [MOCK_USER_ID_2],
    }
    const { result } = renderHook(
      () => useGetAccessApprovalNotifications(request),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.results).toEqual([
        expect.objectContaining({ recipientId: MOCK_USER_ID_2 }),
      ]),
    )
    expect(requestBodies).toEqual([request])
  })
})
