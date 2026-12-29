import type { Mock } from 'vitest'
import {
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from '@/components/entity/page/EntityRefreshAlert'
import {
  getMockDiscussionMessage,
  mockDeletedDiscussionThreadBundle,
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionReplyBundles,
  mockDiscussionThreadBundle,
  mockDiscussionThreadBundle2,
} from '@/mocks/discussion/mock_discussion'
import mockProject from '@/mocks/entity/mockProject'
import { getEntityPermissionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { mockUserProfileData2 } from '@/mocks/user/mock_user_profile'
import { REPLY_COUNT_POLL_INTERVAL_MS } from '@/synapse-queries/forum/useReply'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { THREAD_ID, THREAD_REPLIES } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DiscussionReplyBundle,
  PaginatedResults,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { displayToast } from '../ToastMessage/ToastMessage'
import {
  DELETED_THREAD_TEXT,
  DiscussionThread,
  DiscussionThreadProps,
  SHOW_ALL_REPLIES_TEXT,
  THREAD_TOAST,
} from './DiscussionThread'
import { REPLY_DELETED_TOAST, REPLY_LINK_COPIED_TEXT } from './DiscussionReply'

vi.mock(import('../ToastMessage/ToastMessage'), async importOriginal => ({
  ...(await importOriginal()),
  displayToast: vi.fn(),
}))

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const THREAD_MESSAGE = getMockDiscussionMessage(
  mockDiscussionThreadBundle.messageKey,
)
const REPLY_2_MESSAGE = getMockDiscussionMessage(
  mockDiscussionReplyBundle2.messageKey,
)
const HOST_TITLE = 'Project - syn1 - Discussion'
const REPLY_PLACEHOLDER = 'Write a reply...'

/** Serves the permissions of the thread's project; returns a spy of the requests for them */
function mockPermissions(canModerate: boolean) {
  const onRequest = vi.fn()
  server.use(getEntityPermissionsHandler(REPO, { canModerate }))
  server.events.on('request:start', ({ request }) => {
    if (request.url.endsWith(`/entity/${mockProject.id}/permissions`)) {
      onRequest()
    }
  })
  return onRequest
}

function renderComponent(
  props: Partial<DiscussionThreadProps> = {},
  isAuthenticated = true,
) {
  const user = userEvent.setup()
  render(
    <DiscussionThread
      threadId={mockDiscussionThreadBundle.id}
      limit={10}
      {...props}
    />,
    {
      wrapper: createWrapper(
        isAuthenticated
          ? undefined
          : { accessToken: undefined, isAuthenticated: false },
      ),
    },
  )
  return { user }
}

async function findThreadCommands() {
  await screen.findByText(mockDiscussionThreadBundle.title)
  return screen.findByRole('button', { name: /follow thread/i })
}

describe('DiscussionThread', () => {
  let permissionsRequest: Mock
  beforeEach(() => {
    permissionsRequest = mockPermissions(false)
  })
  afterEach(() => {
    server.events.removeAllListeners()
    sessionStorage.clear()
    vi.useRealTimers()
  })

  it("leaves the page's title to its host", async () => {
    function TitledHost() {
      useDocumentMetadata({ title: HOST_TITLE })
      return (
        <DiscussionThread threadId={mockDiscussionThreadBundle.id} limit={10} />
      )
    }
    render(<TitledHost />, { wrapper: createWrapper() })

    await screen.findByText(mockDiscussionThreadBundle.title)
    expect(document.title).toBe(HOST_TITLE)
  })

  it('renders the author, title, message and the replies that are not deleted', async () => {
    renderComponent()

    await screen.findByText(mockDiscussionThreadBundle.title)
    await screen.findByText(REPLY_2_MESSAGE)
    const replies = screen
      .getAllByRole('article')
      .filter(article => article.id.startsWith('reply'))
    expect(replies.map(reply => reply.id)).toEqual([
      `reply._${mockDiscussionReplyBundle.id}`,
      `reply._${mockDiscussionReplyBundle2.id}`,
    ])
    expect(screen.getAllByText(THREAD_MESSAGE).length).toBeGreaterThan(0)
    expect(
      await screen.findAllByText(`@${mockUserProfileData2.userName}`),
    ).not.toHaveLength(0)
    expect(screen.queryByText(DELETED_THREAD_TEXT)).not.toBeInTheDocument()
  })

  it('shows an error when the thread cannot be loaded', async () => {
    renderComponent({ threadId: 'does-not-exist' })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not find/i,
    )
  })

  it('loads more replies when there are more', async () => {
    const { user } = renderComponent({ limit: 1 })

    await screen.findByText(mockDiscussionThreadBundle.title)
    await waitFor(() =>
      expect(
        document.getElementById(`reply._${mockDiscussionReplyBundle.id}`),
      ).toBeInTheDocument(),
    )
    expect(screen.queryByText(REPLY_2_MESSAGE)).not.toBeInTheDocument()

    await user.click(
      await screen.findByRole('button', { name: 'Show more results' }),
    )

    await screen.findByText(REPLY_2_MESSAGE)
  })

  it('follows and unfollows the thread', async () => {
    const { user } = renderComponent()

    const unfollow = await screen.findByRole('button', {
      name: 'Unfollow thread',
    })
    await waitFor(() => expect(unfollow).toBeEnabled())
    await user.click(unfollow)

    const follow = await screen.findByRole('button', { name: 'Follow thread' })
    await waitFor(() => expect(follow).toBeEnabled())
    await user.click(follow)

    await screen.findByRole('button', { name: 'Unfollow thread' })
  })

  it.each([
    [
      'follow',
      async () => screen.findByRole('button', { name: /follow thread/i }),
    ],
    [
      'reply',
      async () => (await screen.findAllByPlaceholderText(REPLY_PLACEHOLDER))[0],
    ],
  ])(
    'asks an anonymous user to sign in to %s',
    async (_action, findControl) => {
      const { user } = renderComponent({}, false)

      await user.click(await findControl())

      const dialog = await screen.findByRole('dialog')
      expect(dialog).toHaveTextContent(/sign in/i)
      expect(
        screen.queryByRole('button', { name: 'Post' }),
      ).not.toBeInTheDocument()
    },
  )

  it('posts a reply from the reply box, without saying the view is out of date', async () => {
    const { user } = renderComponent()
    await screen.findByText(REPLY_2_MESSAGE)

    await user.click(screen.getAllByPlaceholderText(REPLY_PLACEHOLDER)[0])
    await user.type(
      screen.getAllByPlaceholderText(REPLY_PLACEHOLDER)[0],
      'A new reply',
    )
    await user.click(screen.getByRole('button', { name: 'Post' }))

    expect(await screen.findByText('A new reply')).toBeVisible()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Post' }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })

  it('deletes a reply without saying the view is out of date', async () => {
    let deletedReplies = 0
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE' && request.url.includes('/reply/')) {
        deletedReplies++
      }
    })
    server.use(
      http.get(`${REPO}${THREAD_ID(':threadId')}/replycount`, () =>
        HttpResponse.json({
          count: mockDiscussionReplyBundles.length - deletedReplies,
        }),
      ),
    )
    const { user } = renderComponent({ canModerate: true })

    await user.click(
      (await screen.findAllByRole('button', { name: 'Delete reply' }))[0],
    )
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(
        REPLY_DELETED_TOAST.message,
        'info',
        { title: REPLY_DELETED_TOAST.title },
      ),
    )
    expect(deletedReplies).toBe(1)
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })

  it("shows Edit to the thread's author", async () => {
    renderComponent()
    await findThreadCommands()
    expect(
      screen.getByRole('button', { name: 'Edit thread' }),
    ).toBeInTheDocument()
  })

  it('edits the thread', async () => {
    const { user } = renderComponent()

    await user.click(await screen.findByRole('button', { name: 'Edit thread' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Thread' })
    const title = within(dialog).getByRole('textbox', { name: 'Title' })
    expect(title).toHaveValue(mockDiscussionThreadBundle.title)
    await user.clear(title)
    await user.type(title, 'An edited title')
    await user.click(within(dialog).getByRole('button', { name: 'Post' }))

    expect(await screen.findByText('An edited title')).toBeVisible()
  })

  it('hides edit from users who did not write the thread', async () => {
    renderComponent({ threadId: mockDiscussionThreadBundle2.id })
    await screen.findByText(mockDiscussionThreadBundle2.title)
    await screen.findByRole('button', { name: /follow thread/i })
    expect(
      screen.queryByRole('button', { name: 'Edit thread' }),
    ).not.toBeInTheDocument()
  })

  it('hides moderator commands without the canModerate permission', async () => {
    renderComponent()
    await findThreadCommands()
    await waitFor(() => expect(permissionsRequest).toHaveBeenCalled())
    await screen.findByText(REPLY_2_MESSAGE)
    expect(
      screen.queryByRole('button', { name: 'Delete thread' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Pin thread' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Delete reply' }),
    ).not.toBeInTheDocument()
  })

  it("shows moderator commands from the project's canModerate permission", async () => {
    mockPermissions(true)
    renderComponent()

    await screen.findByRole('button', { name: 'Delete thread' })
    expect(screen.getByRole('button', { name: 'Pin thread' })).toBeVisible()
    expect(
      await screen.findAllByRole('button', { name: 'Delete reply' }),
    ).toHaveLength(2)
  })

  it('uses the canModerate prop instead of the permission', async () => {
    mockPermissions(true)
    renderComponent({ canModerate: false })

    await findThreadCommands()
    await screen.findByText(REPLY_2_MESSAGE)
    expect(
      screen.queryByRole('button', { name: 'Delete thread' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Delete reply' }),
    ).not.toBeInTheDocument()
  })

  it('pins and unpins the thread', async () => {
    const { user } = renderComponent({ canModerate: true })

    await user.click(await screen.findByRole('button', { name: 'Pin thread' }))
    await user.click(
      await screen.findByRole('button', { name: 'Unpin thread' }),
    )
    expect(
      await screen.findByRole('button', { name: 'Pin thread' }),
    ).toBeVisible()
  })

  it('deletes the thread after confirming, then calls onDeletedOrRestored', async () => {
    const onDeletedOrRestored = vi.fn()
    const { user } = renderComponent({ canModerate: true, onDeletedOrRestored })

    await user.click(
      await screen.findByRole('button', { name: 'Delete thread' }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(
      'Are you sure you want to delete this thread?',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onDeletedOrRestored).toHaveBeenCalledTimes(1))
    expect(displayToast).toHaveBeenCalledWith(
      THREAD_TOAST.deleted.message,
      'info',
      { title: THREAD_TOAST.deleted.title },
    )
    await screen.findByText(DELETED_THREAD_TEXT)
  })

  describe('a deleted thread', () => {
    function renderDeletedThread(props: Partial<DiscussionThreadProps> = {}) {
      return renderComponent({
        threadId: mockDeletedDiscussionThreadBundle.id,
        ...props,
      })
    }

    it('shows the banner and hides the reply boxes and commands', async () => {
      renderDeletedThread({ canModerate: true })

      await screen.findByText(DELETED_THREAD_TEXT)
      await screen.findByText(mockDeletedDiscussionThreadBundle.title)
      expect(
        screen.queryByPlaceholderText(REPLY_PLACEHOLDER),
      ).not.toBeInTheDocument()
      for (const name of [
        /follow thread/i,
        'Edit thread',
        'Delete thread',
        'Pin thread',
      ]) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
      }
    })

    it('offers restore only to moderators', async () => {
      renderDeletedThread()

      await screen.findByText(DELETED_THREAD_TEXT)
      await waitFor(() => expect(permissionsRequest).toHaveBeenCalled())
      expect(
        screen.queryByRole('button', { name: 'Restore deleted thread' }),
      ).not.toBeInTheDocument()
    })

    it('restores the thread after confirming, then calls onDeletedOrRestored', async () => {
      mockPermissions(true)
      const onDeletedOrRestored = vi.fn()
      const { user } = renderDeletedThread({ onDeletedOrRestored })

      await user.click(
        await screen.findByRole('button', { name: 'Restore deleted thread' }),
      )
      const dialog = await screen.findByRole('dialog')
      expect(dialog).toHaveTextContent('Confirm Restoration')
      expect(dialog).toHaveTextContent(
        'Are you sure you want to restore this thread?',
      )
      await user.click(within(dialog).getByRole('button', { name: 'Restore' }))

      await waitFor(() => expect(onDeletedOrRestored).toHaveBeenCalledTimes(1))
      expect(displayToast).toHaveBeenCalledWith(
        THREAD_TOAST.restored.message,
        'info',
        { title: THREAD_TOAST.restored.title },
      )
      await waitFor(() =>
        expect(screen.queryByText(DELETED_THREAD_TEXT)).not.toBeInTheDocument(),
      )
    })
  })

  describe('with a replyId', () => {
    it('shows only that reply, highlighted', async () => {
      renderComponent({ replyId: mockDiscussionReplyBundle2.id })

      await screen.findByText(REPLY_2_MESSAGE)
      const replies = screen
        .getAllByRole('article')
        .filter(article => article.id.startsWith('reply'))
      expect(replies).toHaveLength(1)
      expect(replies[0].id).toBe(`reply._${mockDiscussionReplyBundle2.id}`)
      expect(replies[0].className).toMatch(/highlighted/)
      expect(
        screen.queryByRole('button', { name: 'Show more results' }),
      ).not.toBeInTheDocument()
    })

    it('shows a reply that is not on the first page of replies', async () => {
      renderComponent({ replyId: mockDiscussionReplyBundle2.id, limit: 1 })
      expect(await screen.findByText(REPLY_2_MESSAGE)).toBeVisible()
    })

    it('calls onShowAllReplies from "Show all replies" and when the sort changes', async () => {
      const onShowAllReplies = vi.fn()
      const { user } = renderComponent({
        replyId: mockDiscussionReplyBundle2.id,
        onShowAllReplies,
      })

      await user.click(
        await screen.findByRole('button', { name: SHOW_ALL_REPLIES_TEXT }),
      )
      expect(onShowAllReplies).toHaveBeenCalledTimes(1)

      await user.click(screen.getByRole('button', { name: 'Most Recent' }))
      expect(onShowAllReplies).toHaveBeenCalledTimes(2)
    })

    it('does not call onShowAllReplies when the sort changes without a replyId', async () => {
      const onShowAllReplies = vi.fn()
      const { user } = renderComponent({ onShowAllReplies })

      await user.click(
        await screen.findByRole('button', { name: 'Most Recent' }),
      )
      expect(onShowAllReplies).not.toHaveBeenCalled()
      expect(
        screen.queryByRole('button', { name: SHOW_ALL_REPLIES_TEXT }),
      ).not.toBeInTheDocument()
    })
  })

  describe('copying a link to a reply', () => {
    it('has no copy-link command without getReplyUrl', async () => {
      renderComponent()

      // Edit shows the commands of the user's own reply have rendered; Copy link would be among them
      await screen.findByRole('button', { name: 'Edit reply' })
      expect(
        screen.queryByRole('button', { name: 'Copy link to this reply' }),
      ).not.toBeInTheDocument()
    })

    it('copies the URL from getReplyUrl', async () => {
      const getReplyUrl = (replyId: string) =>
        `https://example.org/forum/${replyId}`
      const { user } = renderComponent({
        replyId: mockDiscussionReplyBundle2.id,
        getReplyUrl,
      })

      await user.click(
        await screen.findByRole('button', { name: 'Copy link to this reply' }),
      )

      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith(
          REPLY_LINK_COPIED_TEXT,
          'info',
        ),
      )
      expect(await navigator.clipboard.readText()).toBe(
        getReplyUrl(mockDiscussionReplyBundle2.id),
      )
    })
  })

  it('says when the reply count changes, and Refresh loads the thread and replies again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime.bind(vi),
    })
    render(
      <DiscussionThread threadId={mockDiscussionThreadBundle.id} limit={10} />,
      { wrapper: createWrapper() },
    )
    await screen.findByText(REPLY_2_MESSAGE)

    const newReply: DiscussionReplyBundle = {
      ...mockDiscussionReplyBundle2,
      id: '126',
      createdOn: '2022-10-01',
      messageKey: 'reply-126-message',
    }
    const replies = [
      ...mockDiscussionReplyBundles.filter(reply => !reply.isDeleted),
      newReply,
    ]
    let threadRequests = 0
    server.use(
      http.get(`${REPO}${THREAD_ID(':threadId')}/replycount`, () =>
        HttpResponse.json({ count: mockDiscussionReplyBundles.length + 1 }),
      ),
      http.get(`${REPO}${THREAD_REPLIES(':threadId')}`, () =>
        HttpResponse.json({
          results: replies,
          totalNumberOfResults: replies.length,
        } satisfies PaginatedResults<DiscussionReplyBundle>),
      ),
      http.get(`${REPO}${THREAD_ID(':threadId')}`, () => {
        threadRequests++
        return HttpResponse.json(mockDiscussionThreadBundle)
      }),
    )
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(REPLY_COUNT_POLL_INTERVAL_MS))

    await screen.findByText(OUT_OF_DATE_TEXT)
    expect(
      screen.queryByText(getMockDiscussionMessage(newReply.messageKey)),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: REFRESH_TEXT }))

    await screen.findByText(getMockDiscussionMessage(newReply.messageKey))
    expect(threadRequests).toBeGreaterThan(0)
    await waitFor(() =>
      expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument(),
    )
  })
})
