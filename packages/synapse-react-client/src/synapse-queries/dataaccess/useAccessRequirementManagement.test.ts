import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_SUBMISSION_THREAD_ID } from '@/mocks/dataaccess/mockActReview'
import { mockSubmittedSubmission } from '@/mocks/dataaccess/MockSubmission'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { ApprovalState } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE,
  useGetAccessApprovalInfo,
  useGetAccessRequirementPermissions,
  useGetGeneratedAccessRequirement,
  useGetSubjectAccessRequirements,
  useGetSubmissionForThread,
} from './useAccessRequirementManagement'
import { useCreateAccessApproval } from './useAccessRequirements'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const AR_ID = String(mockManagedACTAccessRequirement.id)
const ERROR_REASON = 'Only ACT members may do this'

describe('useGetSubjectAccessRequirements', () => {
  it("requests an entity's pages until a short one and returns every AR", async () => {
    const requestedPages: (string | null)[][] = []
    const allAccessRequirements = Array.from(
      { length: SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE + 5 },
      (_, index) => ({ ...mockManagedACTAccessRequirement, id: index + 1 }),
    )
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/:id/accessRequirement`,
        ({ request }) => {
          const searchParams = new URL(request.url).searchParams
          const offset = Number(searchParams.get('offset'))
          const limit = Number(searchParams.get('limit'))
          requestedPages.push([
            searchParams.get('offset'),
            searchParams.get('limit'),
          ])
          return HttpResponse.json({
            results: allAccessRequirements.slice(offset, offset + limit),
          })
        },
      ),
    )
    const { result } = renderHook(
      () =>
        useGetSubjectAccessRequirements({
          id: 'syn123',
          type: RestrictableObjectType.ENTITY,
        }),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data).toHaveLength(allAccessRequirements.length),
    )
    expect(requestedPages).toEqual([
      ['0', String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE)],
      [
        String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE),
        String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE),
      ],
    ])
  })

  it("requests a team's ARs from the team service", async () => {
    const requestedTeamIds: unknown[] = []
    server.use(
      http.get(
        `${REPO}/repo/v1/team/:teamId/accessRequirement`,
        ({ params }) => {
          requestedTeamIds.push(params.teamId)
        },
      ),
    )
    const { result } = renderHook(
      () =>
        useGetSubjectAccessRequirements({
          id: String(MOCK_TEAM_ID),
          type: RestrictableObjectType.TEAM,
        }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(requestedTeamIds).toEqual([String(MOCK_TEAM_ID)])
  })
})

describe('useGetGeneratedAccessRequirement', () => {
  it('fetches the AR by ID', async () => {
    const { result } = renderHook(
      () => useGetGeneratedAccessRequirement(AR_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.concreteType).toBe(
        mockManagedACTAccessRequirement.concreteType,
      ),
    )
  })
})

describe('useGetAccessApprovalInfo', () => {
  it("asks for the current user's approvals of the ARs", async () => {
    const requestBodies: unknown[] = []
    server.use(
      http.post(
        `${REPO}/repo/v1/accessApproval/information`,
        async ({ request }) => {
          requestBodies.push(await request.clone().json())
        },
      ),
    )
    const { result } = renderHook(
      () => useGetAccessApprovalInfo([AR_ID, '2']),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.results).toEqual([
        {
          userId: String(MOCK_USER_ID),
          accessRequirementId: AR_ID,
          hasAccessApproval: true,
        },
        {
          userId: String(MOCK_USER_ID),
          accessRequirementId: '2',
          hasAccessApproval: false,
        },
      ]),
    )
    expect(requestBodies).toEqual([
      { userId: String(MOCK_USER_ID), accessRequirementIds: [AR_ID, '2'] },
    ])
  })

  it('sends no request when signed out', async () => {
    const requestCount = recordApprovalInfoRequests()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient({
      accessToken: undefined,
    })
    const { result } = renderHook(() => useGetAccessApprovalInfo([AR_ID]), {
      wrapper: wrapperFn,
    })

    // Signed in, the request goes out once the current user's profile settles
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(requestCount()).toBe(0)
    expect(result.current.data).toBeUndefined()
  })

  it('asks again after an approval is created', async () => {
    const requestCount = recordApprovalInfoRequests()
    const { result } = renderHook(
      () => ({
        info: useGetAccessApprovalInfo([AR_ID]),
        createApproval: useCreateAccessApproval(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.info.isSuccess).toBe(true))
    expect(requestCount()).toBe(1)

    await act(() =>
      result.current.createApproval.mutateAsync({
        requirementId: Number(AR_ID),
        submitterId: String(MOCK_USER_ID),
        accessorId: String(MOCK_USER_ID),
        state: ApprovalState.APPROVED,
      }),
    )

    await waitFor(() => expect(requestCount()).toBe(2))
  })

  it('returns the server error', async () => {
    server.use(
      http.post(`${REPO}/repo/v1/accessApproval/information`, () =>
        HttpResponse.json({ reason: ERROR_REASON }, { status: 403 }),
      ),
    )
    const { result } = renderHook(() => useGetAccessApprovalInfo([AR_ID]), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.error?.reason).toBe(ERROR_REASON))
  })
})

function recordApprovalInfoRequests() {
  let count = 0
  server.use(
    http.post(`${REPO}/repo/v1/accessApproval/information`, () => {
      count++
    }),
  )
  return () => count
}

describe('useGetAccessRequirementPermissions', () => {
  it("fetches the AR's permissions", async () => {
    const requestedIds: unknown[] = []
    server.use(
      http.get(
        `${REPO}/repo/v1/accessRequirement/:requirementId/permissions`,
        ({ params }) => {
          requestedIds.push(params.requirementId)
        },
      ),
    )
    const { result } = renderHook(
      () => useGetAccessRequirementPermissions(AR_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data).toEqual({ canReviewSubmissions: true }),
    )
    expect(requestedIds).toEqual([AR_ID])
  })
})

describe('useGetSubmissionForThread', () => {
  it("fetches the thread's submission", async () => {
    const { result } = renderHook(
      () => useGetSubmissionForThread(MOCK_SUBMISSION_THREAD_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.id).toBe(mockSubmittedSubmission.id),
    )
  })

  it('returns the server error for a non-reviewer', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/dataAccessSubmission/thread/:threadId`, () =>
        HttpResponse.json({ reason: ERROR_REASON }, { status: 403 }),
      ),
    )
    const { result } = renderHook(
      () => useGetSubmissionForThread(MOCK_SUBMISSION_THREAD_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.error?.reason).toBe(ERROR_REASON))
  })
})
