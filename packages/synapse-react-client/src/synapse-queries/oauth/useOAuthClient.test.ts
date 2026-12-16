import { createMockOAuthClientTokenExchangePolicy } from '@/mocks/curation/mockCurationTask'
import {
  getOAuthClientExchangePolicyHandlers,
  MOCK_SAVED_EXCHANGE_POLICY_ETAG,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { OAuthScope } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useDeleteOAuthClientExchangePolicy,
  useGetOAuthClientExchangePolicy,
  useUpdateOAuthClientExchangePolicy,
} from './useOAuthClient'

const policy = createMockOAuthClientTokenExchangePolicy()
const clientId = policy.clientId!
const policyKey =
  MOCK_CONTEXT_VALUE.keyFactory.getOAuthClientExchangePolicyQueryKey(clientId)

const onUpdate = vi.fn()
const onDelete = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  server.use(...getOAuthClientExchangePolicyHandlers({ onUpdate, onDelete }))
})

describe('useOAuthClient exchange policy', () => {
  it("gets the client's exchange policy", async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetOAuthClientExchangePolicy(clientId),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(policy)
  })

  it('gets null for a client with no exchange policy', async () => {
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetOAuthClientExchangePolicy('9999'),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBeNull()
  })

  it('fails with the reason the server refused to read the policy', async () => {
    const reason = 'Only ACT or an administrator may read an exchange policy.'
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/auth/v1/oauth2/client/:id/exchangePolicy`,
        () => HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useGetOAuthClientExchangePolicy(clientId),
      { wrapper: wrapperFn },
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.reason).toBe(reason)
  })

  it("puts the policy, with its etag, at its client's ID and caches the saved policy", async () => {
    const updated = {
      ...policy,
      maxScopes: [OAuthScope.view],
      allowRefresh: false,
    }
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => useUpdateOAuthClientExchangePolicy({ onSuccess }),
      { wrapper: wrapperFn },
    )

    // call under test
    result.current.mutate(updated)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onUpdate).toHaveBeenCalledWith(updated, clientId)
    expect(queryClient.getQueryData(policyKey)).toEqual({
      ...updated,
      etag: MOCK_SAVED_EXCHANGE_POLICY_ETAG,
    })
    expect(onSuccess).toHaveBeenCalled()
  })

  it('deletes the policy and caches that the client has none', async () => {
    const onSuccess = vi.fn()
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    queryClient.setQueryData(policyKey, policy)
    const { result } = renderHook(
      () => useDeleteOAuthClientExchangePolicy({ onSuccess }),
      { wrapper: wrapperFn },
    )

    // call under test
    result.current.mutate(clientId)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onDelete).toHaveBeenCalledWith(clientId)
    expect(queryClient.getQueryData(policyKey)).toBeNull()
    expect(onSuccess).toHaveBeenCalled()
  })
})
