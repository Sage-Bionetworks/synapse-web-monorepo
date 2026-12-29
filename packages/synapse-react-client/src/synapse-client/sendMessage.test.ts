import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { MessageToUser } from '@sage-bionetworks/synapse-types'
import { http } from 'msw'
import { sendMessage } from './SynapseClient'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

/** Records each message sent, then lets the default handler answer it */
function recordMessages() {
  const messages: MessageToUser[] = []
  server.use(
    http.post<never, MessageToUser>(
      `${backendOrigin}/repo/v1/message`,
      async ({ request }) => {
        messages.push(await request.clone().json())
        return undefined
      },
    ),
  )
  return messages
}

describe('sendMessage email links', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it('link the unsubscribe absolutely when the portal is the current origin', async () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      REPO: backendOrigin,
      PORTAL: '/',
    }
    const messages = recordMessages()

    await sendMessage(['1000'], 'Subject', 'Body', MOCK_ACCESS_TOKEN)

    expect(messages[0].notificationUnsubscribeEndpoint).toBe(
      `${window.location.origin}/SignedToken:`,
    )
  })

  it('link the unsubscribe to www.synapse.org when no stack is set on a site outside synapse.org', async () => {
    const messages = recordMessages()

    await sendMessage(['1000'], 'Subject', 'Body', MOCK_ACCESS_TOKEN)

    expect(messages[0].notificationUnsubscribeEndpoint).toBe(
      'https://www.synapse.org/SignedToken:',
    )
  })
})
