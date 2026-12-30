import {
  getMockDiscussionMessage,
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
  mockDiscussionThreadBundle2,
} from '@/mocks/discussion/mock_discussion'
import { resetDiscussionMockData } from '@/mocks/msw/handlers/discussionHandlers'
import '@/mocks/msw/server'
import { mockUserProfileData2 } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DiscussionThread, DiscussionThreadProps } from './DiscussionThread'

const THREAD_MESSAGE = getMockDiscussionMessage(
  mockDiscussionThreadBundle.messageKey,
)
const REPLY_2_MESSAGE = getMockDiscussionMessage(
  mockDiscussionReplyBundle2.messageKey,
)
const REPLY_PLACEHOLDER = 'Write a reply...'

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
  afterEach(() => {
    resetDiscussionMockData()
    sessionStorage.clear()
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

  it('posts a reply from the reply box', async () => {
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
})
