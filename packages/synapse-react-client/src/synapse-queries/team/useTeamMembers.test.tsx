import '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { renderHook, waitFor } from '@testing-library/react'
import { useAddMemberToTeam } from './useTeamMembers'

describe('useAddMemberToTeam', () => {
  it("invalidates the user's team lists, which the joined team is now in, and calls the caller's onSuccess", async () => {
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const userTeamsQueryKey =
      MOCK_CONTEXT_VALUE.keyFactory.getUserTeamsByNameQueryKey(
        String(MOCK_USER_ID),
      )
    queryClient.setQueryData(userTeamsQueryKey, { pages: [], pageParams: [] })
    const onSuccess = vi.fn()
    const variables = { teamId: mockTeamData.id, userId: String(MOCK_USER_ID) }

    const { result } = renderHook(() => useAddMemberToTeam({ onSuccess }), {
      wrapper: wrapperFn,
    })
    result.current.mutate(variables)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(userTeamsQueryKey)?.isInvalidated).toBe(
      true,
    )
    expect(onSuccess).toHaveBeenCalledWith(
      expect.anything(),
      variables,
      undefined,
      expect.anything(),
    )
  })
})
