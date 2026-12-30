import {
  getMockDiscussionMessage,
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import { getEntityPermissionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { SHOW_ALL_REPLIES_TEXT } from '@/components/Forum/DiscussionThread'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GwtDiscussionThread, { GWT_REPLY_ID_PARAMETER } from './DiscussionThread'

const THREAD_PATH = `/SynapseForum:threadId=${mockDiscussionThreadBundle.id}`
const REPLY_2_MESSAGE = getMockDiscussionMessage(
  mockDiscussionReplyBundle2.messageKey,
)

function getShownReplyIds() {
  return screen
    .getAllByRole('article')
    .filter(article => article.id.startsWith('reply'))
    .map(article => article.id)
}

function renderAt(url: string) {
  window.history.replaceState({}, '', url)
  const user = userEvent.setup()
  render(
    <GwtDiscussionThread threadId={mockDiscussionThreadBundle.id} limit={10} />,
    { wrapper: createWrapper() },
  )
  return { user }
}

describe('GwtDiscussionThread', () => {
  beforeEach(() => {
    server.use(
      getEntityPermissionsHandler(
        getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        { canModerate: false },
      ),
    )
  })
  afterEach(() => {
    window.history.replaceState({}, '', '/')
  })

  it(`shows only the reply ?${GWT_REPLY_ID_PARAMETER}= names, until all replies are shown`, async () => {
    const { user } = renderAt(
      `${THREAD_PATH}?${GWT_REPLY_ID_PARAMETER}=${mockDiscussionReplyBundle2.id}`,
    )

    await screen.findByText(REPLY_2_MESSAGE)
    expect(getShownReplyIds()).toEqual([
      `reply._${mockDiscussionReplyBundle2.id}`,
    ])

    await user.click(
      screen.getByRole('button', { name: SHOW_ALL_REPLIES_TEXT }),
    )

    await waitFor(() =>
      expect(getShownReplyIds()).toEqual([
        `reply._${mockDiscussionReplyBundle.id}`,
        `reply._${mockDiscussionReplyBundle2.id}`,
      ]),
    )
    expect(window.location.search).not.toContain(GWT_REPLY_ID_PARAMETER)
  })

  it(`copies a reply link with ?${GWT_REPLY_ID_PARAMETER}=`, async () => {
    const { user } = renderAt(THREAD_PATH)

    await screen.findByText(REPLY_2_MESSAGE)
    await user.click(
      screen.getAllByRole('button', { name: 'Copy link to this reply' })[1],
    )

    await waitFor(async () =>
      expect(await navigator.clipboard.readText()).toBe(
        `${window.location.origin}${THREAD_PATH}?${GWT_REPLY_ID_PARAMETER}=${mockDiscussionReplyBundle2.id}`,
      ),
    )
  })
})
