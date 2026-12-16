import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import {
  mockSubmittedVerificationSubmission,
  mockVerificationSubmissions,
} from '@/mocks/verification/mockVerificationSubmissions'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSignedTokenEndpoint } from '@/utils/places/SignedTokenPlaceToken'
import { VerificationStateEnum } from '@sage-bionetworks/synapse-client'
import { VerificationStateEnum as LegacyVerificationStateEnum } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useListVerificationSubmissionsInfinite,
  useUpdateVerificationSubmission,
  VERIFICATION_SUBMISSIONS_PAGE_SIZE,
} from './useVerificationSubmission'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function recordListRequests() {
  const searchParams: Record<string, string>[] = []
  server.use(
    http.get(`${REPO}/repo/v1/verificationSubmission`, ({ request }) => {
      searchParams.push(
        Object.fromEntries(new URL(request.url).searchParams.entries()),
      )
    }),
  )
  return searchParams
}

describe('useListVerificationSubmissionsInfinite', () => {
  it('sends the state and submitter filters with the first page', async () => {
    const searchParams = recordListRequests()
    const { result } = renderHook(
      () =>
        useListVerificationSubmissionsInfinite({
          state: VerificationStateEnum.SUBMITTED,
          submitterId: String(MOCK_USER_ID_2),
        }),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.pages[0].results).toEqual([
        mockSubmittedVerificationSubmission,
      ]),
    )
    expect(searchParams).toEqual([
      {
        currentVerificationState: VerificationStateEnum.SUBMITTED,
        verifiedUserId: String(MOCK_USER_ID_2),
        limit: String(VERIFICATION_SUBMISSIONS_PAGE_SIZE),
        offset: '0',
      },
    ])
    expect(result.current.hasNextPage).toBe(false)
  })

  it('requests the next offset only after a full page', async () => {
    const searchParams: (string | null)[] = []
    server.use(
      http.get(`${REPO}/repo/v1/verificationSubmission`, ({ request }) => {
        const offset = new URL(request.url).searchParams.get('offset')
        searchParams.push(offset)
        return HttpResponse.json({
          results:
            offset === '0'
              ? Array.from(
                  { length: VERIFICATION_SUBMISSIONS_PAGE_SIZE },
                  (_, index) => ({ id: String(index) }),
                )
              : [{ id: 'last' }],
        })
      }),
    )
    const { result } = renderHook(
      () => useListVerificationSubmissionsInfinite({}),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.hasNextPage).toBe(true))

    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.hasNextPage).toBe(false)
    expect(searchParams).toEqual([
      '0',
      String(VERIFICATION_SUBMISSIONS_PAGE_SIZE),
    ])
  })
})

describe('useUpdateVerificationSubmission', () => {
  it('sends the state with the SignedToken unsubscribe endpoint, refreshes the list, then calls onSuccess', async () => {
    const requests: unknown[] = []
    server.use(
      http.post(
        `${REPO}/repo/v1/verificationSubmission/:id/state`,
        async ({ request, params }) => {
          requests.push({
            id: params.id,
            notificationUnsubscribeEndpoint: new URL(
              request.url,
            ).searchParams.get('notificationUnsubscribeEndpoint'),
            body: await request.clone().json(),
          })
        },
      ),
    )
    const onSuccess = vi.fn()
    const { result } = renderHook(
      () => ({
        submitted: useListVerificationSubmissionsInfinite({
          state: VerificationStateEnum.SUBMITTED,
        }),
        update: useUpdateVerificationSubmission({ onSuccess }),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() =>
      expect(result.current.submitted.data?.pages[0].results).toHaveLength(1),
    )
    const variables = {
      id: mockSubmittedVerificationSubmission.id!,
      verificationState: {
        state: LegacyVerificationStateEnum.APPROVED,
        notes: 'Looks good',
      },
    }

    await act(() => result.current.update.mutateAsync(variables))

    expect(requests).toEqual([
      {
        id: mockSubmittedVerificationSubmission.id,
        notificationUnsubscribeEndpoint: getSignedTokenEndpoint(),
        body: { state: VerificationStateEnum.APPROVED, notes: 'Looks good' },
      },
    ])
    await waitFor(() =>
      expect(result.current.submitted.data?.pages[0].results).toHaveLength(0),
    )
    expect(onSuccess).toHaveBeenCalledWith(
      undefined,
      variables,
      undefined,
      expect.anything(),
    )
    // The mock service changes a copy, so the fixture stays as declared
    expect(mockVerificationSubmissions[0].stateHistory).toHaveLength(1)
  })
})
