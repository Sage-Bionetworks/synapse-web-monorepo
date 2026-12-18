import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_SUBMISSION_THREAD_ID } from '@/mocks/dataaccess/mockActReview'
import { mockSubmittedSubmission } from '@/mocks/dataaccess/MockSubmission'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import {
  ApprovalState,
  MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  RestrictableObjectType as LegacyRestrictableObjectType,
} from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import {
  SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE,
  useConvertAccessRequirement,
  useDeleteAccessRequirement,
  useGetAccessApprovalInfo,
  useGetAccessRequirementPermissions,
  useGetGeneratedAccessRequirement,
  useGetSubjectAccessRequirements,
  useGetSubmissionForThread,
  useInvalidateAccessRequirementQueries,
} from './useAccessRequirementManagement'
import {
  useCreateAccessApproval,
  useCreateLockAccessRequirement,
} from './useAccessRequirements'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const keyFactory = new KeyFactory(MOCK_ACCESS_TOKEN)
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
      isAuthenticated: false,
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

/** Every cache an access requirement change can leave stale */
function seedAccessRequirementQueries(queryClient: QueryClient) {
  const keys = [
    keyFactory.getAccessRequirementQueryKey(AR_ID),
    keyFactory.getGeneratedAccessRequirementQueryKey(AR_ID),
    keyFactory.getSubjectAccessRequirementsQueryKey({
      id: 'syn123',
      type: RestrictableObjectType.ENTITY,
    }),
    keyFactory.searchAccessRequirementsQueryKey({ nameContains: 'x' }),
    keyFactory.getRestrictionInformationQueryKey({
      objectId: 'syn123',
      restrictableObjectType: LegacyRestrictableObjectType.ENTITY,
    }),
    keyFactory.getEntityAccessRequirementsQueryKey('syn123'),
    keyFactory.getTeamAccessRequirementsQueryKey(String(MOCK_TEAM_ID)),
    keyFactory.getEntityActionsRequiredQueryKey('syn123'),
    keyFactory.getDownloadListBaseQueryKey(),
  ]
  keys.forEach(key => queryClient.setQueryData(key, {}))
  return keys
}

/** A cache no access requirement change affects */
function seedUnrelatedQuery(queryClient: QueryClient) {
  const key = keyFactory.getAllAccessorGroupsQueryKey()
  queryClient.setQueryData(key, {})
  return key
}

describe('useInvalidateAccessRequirementQueries', () => {
  it('invalidates every AR-dependent cache and nothing else', async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keys = seedAccessRequirementQueries(queryClient)
    const unrelatedKey = seedUnrelatedQuery(queryClient)
    const { result } = renderHook(
      () => useInvalidateAccessRequirementQueries(),
      { wrapper: wrapperFn },
    )

    await act(() => result.current())

    keys.forEach(key =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
    expect(queryClient.getQueryState(unrelatedKey)?.isInvalidated).toBe(false)
  })
})

describe('useCreateLockAccessRequirement', () => {
  it('locks the entity, invalidates every AR-dependent cache, then calls onSuccess', async () => {
    const lockedEntityIds: unknown[] = []
    server.use(
      http.post(
        `${REPO}/repo/v1/entity/:entityId/lockAccessRequirement`,
        ({ params }) => {
          lockedEntityIds.push(params.entityId)
          return HttpResponse.json(mockManagedACTAccessRequirement)
        },
      ),
    )
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keys = seedAccessRequirementQueries(queryClient)
    const { result } = renderHook(
      () => useCreateLockAccessRequirement({ onSuccess }),
      { wrapper: wrapperFn },
    )

    await act(() => result.current.mutateAsync('syn123'))

    expect(lockedEntityIds).toEqual(['syn123'])
    keys.forEach(key =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
    expect(onSuccess).toHaveBeenCalledWith(
      mockManagedACTAccessRequirement,
      'syn123',
      undefined,
      expect.anything(),
    )
  })
})

describe('useDeleteAccessRequirement', () => {
  it('deletes the AR, invalidates its, subject and search queries, then calls onSuccess', async () => {
    const deletedIds: unknown[] = []
    server.use(
      http.delete(
        `${REPO}/repo/v1/accessRequirement/:requirementId`,
        ({ params }) => {
          deletedIds.push(params.requirementId)
        },
      ),
    )
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keys = seedAccessRequirementQueries(queryClient)
    const { result } = renderHook(
      () => useDeleteAccessRequirement({ onSuccess }),
      { wrapper: wrapperFn },
    )

    await act(() => result.current.mutateAsync(AR_ID))

    expect(deletedIds).toEqual([AR_ID])
    keys.forEach(key =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
    expect(onSuccess).toHaveBeenCalledWith(
      undefined,
      AR_ID,
      undefined,
      expect.anything(),
    )
  })

  it('returns the server error without invalidating or calling onSuccess', async () => {
    server.use(
      http.delete(`${REPO}/repo/v1/accessRequirement/:requirementId`, () =>
        HttpResponse.json({ reason: ERROR_REASON }, { status: 403 }),
      ),
    )
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const [arKey] = seedAccessRequirementQueries(queryClient)
    const { result } = renderHook(
      () => useDeleteAccessRequirement({ onSuccess }),
      { wrapper: wrapperFn },
    )

    await act(() => result.current.mutateAsync(AR_ID).catch(() => undefined))

    await waitFor(() => expect(result.current.error?.reason).toBe(ERROR_REASON))
    expect(queryClient.getQueryState(arKey)?.isInvalidated).toBe(false)
    expect(onSuccess).not.toHaveBeenCalled()
  })
})

describe('useConvertAccessRequirement', () => {
  it('sends the conversion, invalidates the AR queries, then calls onSuccess', async () => {
    const requestBodies: unknown[] = []
    server.use(
      http.put(
        `${REPO}/repo/v1/accessRequirement/conversion`,
        async ({ request }) => {
          requestBodies.push(await request.clone().json())
        },
      ),
    )
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const keys = seedAccessRequirementQueries(queryClient)
    const { result } = renderHook(
      () => useConvertAccessRequirement({ onSuccess }),
      { wrapper: wrapperFn },
    )
    const request = {
      accessRequirementId: AR_ID,
      etag: 'etag',
      currentVersion: 1,
    }

    await act(() => result.current.mutateAsync(request))

    expect(requestBodies).toEqual([request])
    await waitFor(() =>
      expect(result.current.data?.concreteType).toBe(
        MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
      ),
    )
    const converted = result.current.data
    keys.forEach(key =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
    expect(onSuccess).toHaveBeenCalledWith(
      converted,
      request,
      undefined,
      expect.anything(),
    )
  })

  it('returns the server error without calling onSuccess', async () => {
    server.use(
      http.put(`${REPO}/repo/v1/accessRequirement/conversion`, () =>
        HttpResponse.json({ reason: ERROR_REASON }, { status: 400 }),
      ),
    )
    const onSuccess = vi.fn()
    const { result } = renderHook(
      () => useConvertAccessRequirement({ onSuccess }),
      { wrapper: createWrapper() },
    )

    await act(() =>
      result.current
        .mutateAsync({ accessRequirementId: AR_ID })
        .catch(() => undefined),
    )

    await waitFor(() => expect(result.current.error?.reason).toBe(ERROR_REASON))
    expect(onSuccess).not.toHaveBeenCalled()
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
