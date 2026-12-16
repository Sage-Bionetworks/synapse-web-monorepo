import {
  getMockDiscussionMessage,
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
} from '@/mocks/discussion/mock_discussion'
import { resetDiscussionMockData } from '@/mocks/msw/handlers/discussionHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DiscussionReplyBundle } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { displayToast } from '../ToastMessage/ToastMessage'
import {
  DiscussionReply,
  DiscussionReplyProps,
  REPLY_DELETED_TOAST,
  REPLY_LINK_COPIED_TEXT,
} from './DiscussionReply'
import styles from './DiscussionReply.module.scss'

vi.mock(import('../ToastMessage/ToastMessage'), async importOriginal => ({
  ...(await importOriginal()),
  displayToast: vi.fn(),
}))

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPLY_URL = 'https://www.synapse.org/Synapse:syn1/discussion/threadId=1'
// mockDiscussionReplyBundle2 was written by the current user, mockDiscussionReplyBundle by someone else
const AUTHORED_REPLY = mockDiscussionReplyBundle2
const OTHERS_REPLY = mockDiscussionReplyBundle

function renderReply(
  reply: DiscussionReplyBundle,
  props: Partial<DiscussionReplyProps> = {},
) {
  const user = userEvent.setup()
  render(<DiscussionReply reply={reply} replyUrl={REPLY_URL} {...props} />, {
    wrapper: createWrapper(),
  })
  return { user }
}

async function findMessage(reply: DiscussionReplyBundle) {
  return (
    await screen.findAllByText(getMockDiscussionMessage(reply.messageKey))
  )[0]
}

describe('DiscussionReply', () => {
  afterEach(() => {
    resetDiscussionMockData()
  })

  it('copies the link to the reply', async () => {
    const { user } = renderReply(OTHERS_REPLY)

    await user.click(
      await screen.findByRole('button', { name: 'Copy link to this reply' }),
    )

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(REPLY_LINK_COPIED_TEXT, 'info'),
    )
    expect(await navigator.clipboard.readText()).toBe(REPLY_URL)
  })

  it('lets the author edit the reply, starting from its text', async () => {
    const { user } = renderReply(AUTHORED_REPLY)

    await user.click(await screen.findByRole('button', { name: 'Edit reply' }))

    const dialog = await screen.findByRole('dialog', { name: 'Edit Reply' })
    expect(within(dialog).getByRole('textbox')).toHaveValue(
      getMockDiscussionMessage(AUTHORED_REPLY.messageKey),
    )
  })

  it('hides edit from users who did not write the reply', async () => {
    renderReply(OTHERS_REPLY)

    await findMessage(OTHERS_REPLY)
    expect(
      screen.queryByRole('button', { name: 'Edit reply' }),
    ).not.toBeInTheDocument()
  })

  it('lets a moderator delete the reply after confirming, then calls onDeleted', async () => {
    const onDelete = vi.fn()
    const onDeleted = vi.fn()
    server.events.on('request:start', ({ request }) => {
      if (
        request.method === 'DELETE' &&
        request.url === `${REPO}/repo/v1/reply/${OTHERS_REPLY.id}`
      ) {
        onDelete()
      }
    })
    const { user } = renderReply(OTHERS_REPLY, {
      canModerate: true,
      onDeleted,
    })

    await user.click(
      await screen.findByRole('button', { name: 'Delete reply' }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(
      'Are you sure you want to delete this reply?',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(
        REPLY_DELETED_TOAST.message,
        'info',
        { title: REPLY_DELETED_TOAST.title },
      ),
    )
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDeleted).toHaveBeenCalledTimes(1)
    server.events.removeAllListeners()
  })

  it('does not call onDeleted when the deletion is cancelled', async () => {
    const onDeleted = vi.fn()
    const { user } = renderReply(OTHERS_REPLY, {
      canModerate: true,
      onDeleted,
    })

    await user.click(
      await screen.findByRole('button', { name: 'Delete reply' }),
    )
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('hides delete from users who cannot moderate', async () => {
    renderReply(AUTHORED_REPLY)

    await screen.findByRole('button', { name: 'Edit reply' })
    expect(
      screen.queryByRole('button', { name: 'Delete reply' }),
    ).not.toBeInTheDocument()
  })

  it('hides every command when the thread is deleted', async () => {
    renderReply(AUTHORED_REPLY, { canModerate: true, isThreadDeleted: true })

    await findMessage(AUTHORED_REPLY)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('highlights the reply when asked to', async () => {
    renderReply(AUTHORED_REPLY, { isHighlighted: true })

    await findMessage(AUTHORED_REPLY)
    expect(screen.getByRole('article')).toHaveClass(styles.highlighted)
  })

  it('does not highlight the reply by default', async () => {
    renderReply(AUTHORED_REPLY)

    await findMessage(AUTHORED_REPLY)
    expect(screen.getByRole('article')).not.toHaveClass(styles.highlighted)
  })
})
