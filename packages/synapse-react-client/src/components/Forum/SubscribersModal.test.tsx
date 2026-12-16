import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  SubscriberPagedResults,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import {
  FOLLOWERS_TITLE,
  LOAD_MORE_FOLLOWERS_TEXT,
  SubscribersModal,
} from './SubscribersModal'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const SUBSCRIBER_COUNT_URL = `${REPO_ORIGIN}/repo/v1/subscription/subscribers/count`
const SUBSCRIBERS_URL = `${REPO_ORIGIN}/repo/v1/subscription/subscribers`

function serveSubscriberCount(response: () => Response) {
  server.use(http.post(SUBSCRIBER_COUNT_URL, response))
}

function ControlledSubscribersModal() {
  const [showModal, setShowModal] = useState(false)
  return (
    <SubscribersModal
      id="123"
      objectType={SubscriptionObjectType.FORUM}
      showModal={showModal}
      handleModal={setShowModal}
    />
  )
}

function renderModal() {
  render(<ControlledSubscribersModal />, { wrapper: createWrapper() })
}

describe('SubscribersModal', () => {
  it('shows the followers, a page at a time', async () => {
    serveSubscriberCount(() => HttpResponse.json({ count: 2 }))
    server.use(
      http.post(SUBSCRIBERS_URL, ({ request }) => {
        const page: SubscriberPagedResults = new URL(
          request.url,
        ).searchParams.has('nextPageToken')
          ? { subscribers: [String(MOCK_USER_ID_2)] }
          : { subscribers: [String(MOCK_USER_ID)], nextPageToken: 'next' }
        return HttpResponse.json(page)
      }),
    )
    renderModal()

    await userEvent.click(
      await screen.findByRole('button', { name: `${FOLLOWERS_TITLE} (2)` }),
    )
    const dialog = await screen.findByRole('dialog', { name: FOLLOWERS_TITLE })
    await within(dialog).findByText(`@${MOCK_USER_NAME}`)
    expect(within(dialog).queryByText(`@${MOCK_USER_NAME_2}`)).toBeNull()

    await userEvent.click(
      within(dialog).getByRole('button', { name: LOAD_MORE_FOLLOWERS_TEXT }),
    )

    await within(dialog).findByText(`@${MOCK_USER_NAME_2}`)
    within(dialog).getByText(`@${MOCK_USER_NAME}`)
    expect(
      within(dialog).queryByRole('button', { name: LOAD_MORE_FOLLOWERS_TEXT }),
    ).toBeNull()
  })

  it('hides the followers link while nobody follows the topic', async () => {
    let wasCounted = false
    serveSubscriberCount(() => {
      wasCounted = true
      return HttpResponse.json({ count: 0 })
    })
    renderModal()

    await vi.waitFor(() => expect(wasCounted).toBe(true))
    expect(
      screen.queryByRole('button', { name: new RegExp(FOLLOWERS_TITLE) }),
    ).toBeNull()
  })

  it('shows the followers link without a number when the count cannot be loaded', async () => {
    serveSubscriberCount(() =>
      HttpResponse.json({ reason: 'server error' }, { status: 500 }),
    )
    renderModal()

    expect(
      await screen.findByRole('button', { name: FOLLOWERS_TITLE }),
    ).toBeVisible()
  })
})
