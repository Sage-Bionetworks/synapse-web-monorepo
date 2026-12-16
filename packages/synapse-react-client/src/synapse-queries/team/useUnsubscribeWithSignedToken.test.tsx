import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  NotificationSettingsSignedToken,
  SynapseClient,
} from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useUnsubscribeWithSignedToken } from './useUnsubscribeWithSignedToken'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const UNSUBSCRIBE_PATH = `${backendOrigin}/repo/v1/notificationSettings`

const TOKEN: NotificationSettingsSignedToken = {
  concreteType:
    'org.sagebionetworks.repo.model.message.NotificationSettingsSignedToken',
  userId: String(MOCK_USER_ID),
  settings: { sendEmailNotifications: false },
  hmac: 'mock-hmac',
}

describe('useUnsubscribeWithSignedToken', () => {
  it('sends the token and resolves to the message Synapse returns', async () => {
    const onRequest = vi.fn<(body: unknown) => void>()
    server.use(
      http.put(UNSUBSCRIBE_PATH, async ({ request }) => {
        onRequest(await request.json())
        return undefined
      }),
    )
    const { wrapperFn } = createWrapperAndQueryClient()
    const { result } = renderHook(() => useUnsubscribeWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(onRequest).toHaveBeenCalledWith(TOKEN)
    expect(result.current.data).toEqual({
      message: 'You have been unsubscribed from Synapse emails.',
    })
  })

  it("sends no session, so an expired session can't stop it", async () => {
    const authorizations: (string | null)[] = []
    server.use(
      http.put(UNSUBSCRIBE_PATH, ({ request }) => {
        const authorization = request.headers.get('Authorization')
        authorizations.push(authorization)
        if (authorization) {
          return HttpResponse.json(
            { reason: 'Session expired' },
            { status: 401 },
          )
        }
        return HttpResponse.json({ message: 'Unsubscribed' })
      }),
    )
    // The session's client fails every call it makes, as a client with a rejected session would
    const sessionFetch = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        Response.json({ reason: 'Session expired' }, { status: 401 }),
      ),
    )
    const sessionClient = new SynapseClient({
      basePath: backendOrigin,
      accessToken: 'expired-session',
      fetchApi: sessionFetch,
    })
    const { wrapperFn } = createWrapperAndQueryClient({
      synapseClient: sessionClient,
    })
    const { result } = renderHook(() => useUnsubscribeWithSignedToken(), {
      wrapper: wrapperFn,
    })
    result.current.mutate(TOKEN)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ message: 'Unsubscribed' })
    expect(authorizations).toEqual([null])
    expect(sessionFetch).not.toHaveBeenCalled()
  })
})
