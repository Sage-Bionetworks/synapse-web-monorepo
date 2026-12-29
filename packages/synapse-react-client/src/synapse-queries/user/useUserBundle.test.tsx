import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { MOCK_ANONYMOUS_PRINCIPAL_ID } from '@/mocks/realm/mockRealmPrincipal'
import { mockUserProfileData } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { USER_PROFILE } from '@/utils/APIConstants'
import { renderHook, waitFor } from '@testing-library/react'
import { useGetSignedInUserProfile } from './useUserBundle'

describe('useGetSignedInUserProfile', () => {
  it("gives a signed-out viewer no profile, though the anonymous user's is cached", async () => {
    const profileRequests: string[] = []
    const onRequestStart = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname.endsWith(USER_PROFILE)) {
        profileRequests.push(request.url)
      }
    }
    server.events.on('request:start', onRequestStart)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
    })
    const { wrapperFn, queryClient } = createWrapperAndQueryClient({
      isAuthenticated: false,
    })
    // A signed-out visitor still holds the anonymous user's access token, so the cache may hold that user's profile
    queryClient.setQueryData(
      MOCK_CONTEXT_VALUE.keyFactory.getCurrentUserProfileQueryKey(),
      { ...mockUserProfileData, ownerId: String(MOCK_ANONYMOUS_PRINCIPAL_ID) },
    )

    const { result } = renderHook(() => useGetSignedInUserProfile(), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(result.current).toEqual({
      data: undefined,
      isPending: false,
      error: null,
    })
    expect(profileRequests).toEqual([])
  })

  it('gives a signed-in viewer their profile, pending until it loads', async () => {
    const { result } = renderHook(() => useGetSignedInUserProfile(), {
      wrapper: createWrapperAndQueryClient().wrapperFn,
    })

    expect(result.current.isPending).toBe(true)
    await waitFor(() =>
      expect(result.current.data?.ownerId).toBe(mockUserProfileData.ownerId),
    )
    expect(result.current.isPending).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it("neither fetches nor gives a signed-in viewer's profile when disabled", () => {
    const onRequestStart = vi.fn()
    server.events.on('request:start', onRequestStart)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
    })
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    queryClient.setQueryData(
      MOCK_CONTEXT_VALUE.keyFactory.getCurrentUserProfileQueryKey(),
      mockUserProfileData,
    )

    const { result } = renderHook(
      () => useGetSignedInUserProfile({ enabled: false }),
      { wrapper: wrapperFn },
    )

    expect(result.current).toEqual({
      data: undefined,
      isPending: false,
      error: null,
    })
    expect(onRequestStart).not.toHaveBeenCalled()
  })
})
