import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { renderHook, waitFor } from '@testing-library/react'
import { useWidgetPrincipalId } from './useWidgetPrincipalId'

function renderPrincipalIdHook(includePrincipalId: string | undefined) {
  return renderHook(() => useWidgetPrincipalId(includePrincipalId), {
    wrapper: createWrapper(),
  })
}

const NO_PRINCIPAL_ID = {
  principalId: undefined,
  isPending: false,
  error: null,
}

describe('useWidgetPrincipalId', () => {
  it("gives the signed-in user's principal ID when the widget asks for it", async () => {
    const { result } = renderPrincipalIdHook('TRUE')
    expect(result.current.isPending).toBe(true)
    await waitFor(() =>
      expect(result.current).toEqual({
        principalId: String(MOCK_USER_ID),
        isPending: false,
        error: null,
      }),
    )
  })

  it.each([undefined, 'false'])(
    'fetches no principal ID for includePrincipalId=%s',
    includePrincipalId => {
      const onRequest = vi.fn()
      server.events.on('request:start', onRequest)
      const { result } = renderPrincipalIdHook(includePrincipalId)
      expect(result.current).toEqual(NO_PRINCIPAL_ID)
      expect(onRequest).not.toHaveBeenCalled()
      server.events.removeListener('request:start', onRequest)
    },
  )
})
