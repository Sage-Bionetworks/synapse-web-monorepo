import {
  getMockEvaluationAcl,
  MOCK_EVALUATION_ID,
  mockAdministratorEvaluationPermissions,
} from '@/mocks/entity/mockEvaluationQueue'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  AccessControlList,
  ACCESS_TYPE,
} from '@sage-bionetworks/synapse-client'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useGetEvaluationAcl,
  useGetUserEvaluationPermissions,
  useUpdateEvaluationAcl,
} from './useEvaluationAcl'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

describe('useGetEvaluationAcl', () => {
  it("reads the queue's ACL", async () => {
    const { result } = renderHook(
      () => useGetEvaluationAcl(MOCK_EVALUATION_ID),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(
      getMockEvaluationAcl(MOCK_EVALUATION_ID),
    )
  })
})

describe('useGetUserEvaluationPermissions', () => {
  it("reads the caller's permissions on the queue", async () => {
    const { result } = renderHook(
      () => useGetUserEvaluationPermissions(MOCK_EVALUATION_ID),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(mockAdministratorEvaluationPermissions)
  })
})

describe('useUpdateEvaluationAcl', () => {
  it('saves the ACL, caches the saved ACL and refreshes the permissions', async () => {
    const permissionsRequests = vi.fn()
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/:evalId/permissions`, () => {
        permissionsRequests()
        return HttpResponse.json(mockAdministratorEvaluationPermissions)
      }),
    )
    const { result } = renderHook(
      () => ({
        acl: useGetEvaluationAcl(MOCK_EVALUATION_ID),
        permissions: useGetUserEvaluationPermissions(MOCK_EVALUATION_ID),
        update: useUpdateEvaluationAcl(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.permissions.isSuccess).toBe(true))
    expect(permissionsRequests).toHaveBeenCalledTimes(1)

    const changed: AccessControlList = {
      ...getMockEvaluationAcl(MOCK_EVALUATION_ID),
      resourceAccess: new Set([
        { principalId: MOCK_USER_ID, accessType: new Set([ACCESS_TYPE.READ]) },
      ]),
    }
    let saved: AccessControlList | undefined
    await act(async () => {
      saved = await result.current.update.mutateAsync(changed)
    })

    expect(saved).toEqual({ ...changed, etag: `${changed.etag}-updated` })
    await waitFor(() => expect(permissionsRequests).toHaveBeenCalledTimes(2))
    expect(result.current.acl.data).toEqual(saved)
  })
})
