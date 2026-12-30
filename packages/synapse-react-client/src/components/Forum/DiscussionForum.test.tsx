import * as DiscussionThreadModule from '@/components/Forum/DiscussionThread'
import * as ForumThreadEditorModule from '@/components/Forum/ForumThreadEditor'
import * as ForumSearchModule from '@/components/ForumSearch/ForumSearch'
import {
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from '@/components/entity/page/EntityRefreshAlert'
import { TITLE as SIGN_IN_REQUIRED_TITLE } from '@/components/SignInRequiredModal/SignInRequiredModal'
import {
  mockDeletedDiscussionThreadBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
  MOCK_FORUM_ID,
} from '@/mocks/discussion/mock_discussion'
import mockProject from '@/mocks/entity/mockProject'
import { server } from '@/mocks/msw/server'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DEFAULT_FORUM_THREAD_ID,
  DiscussionLocation,
} from '@/utils/places/DiscussionPlaceToken'
import {
  DiscussionFilter,
  DiscussionThreadBundle,
  PaginatedResults,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
  useSearchParams,
} from 'react-router'
import DiscussionForum, {
  DELETED_THREADS_TITLE,
  DISCUSSION_HEADING,
  EMPTY_FORUM_TEXT,
  FOLLOW_TEXT,
  NEW_THREAD_TEXT,
  SHOW_ALL_THREADS_TEXT,
  UNFOLLOW_TEXT,
} from './DiscussionForum'
import { FOLLOWERS_TITLE } from './SubscribersModal'

const RealDiscussionThread = DiscussionThreadModule.DiscussionThread
const RealForumSearch = ForumSearchModule.default
/** Whether this test renders the real thread and search instead of their stand-ins */
let rendersRealChildren = false

vi.spyOn(DiscussionThreadModule, 'DiscussionThread').mockImplementation(
  props =>
    rendersRealChildren ? (
      <RealDiscussionThread {...props} />
    ) : (
      <div data-testid="DiscussionThread">
        {props.threadId} {props.replyId}
        <button onClick={props.onShowAllReplies}>show all replies</button>
        <button onClick={props.onDeletedOrRestored}>delete thread</button>
      </div>
    ),
)
vi.spyOn(ForumThreadEditorModule, 'ForumThreadEditor').mockImplementation(
  props => (
    <>
      {props.openDialog && (
        <div role="dialog" aria-label="thread editor">
          <button
            onClick={() => {
              props.onSaved?.()
              props.onClose()
            }}
          >
            save thread
          </button>
          <button onClick={props.onClose}>cancel editor</button>
        </div>
      )}
    </>
  ),
)
vi.spyOn(ForumSearchModule, 'default').mockImplementation(props =>
  rendersRealChildren ? (
    <RealForumSearch {...props} />
  ) : (
    <button onClick={() => props.onSearchResultsVisible?.(true)}>
      show search results
    </button>
  ),
)

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const FORUM_THREADS_URL = `${REPO_ORIGIN}/repo/v1/forum/:forumId/threads`
const THREAD_COUNT_URL = `${REPO_ORIGIN}/repo/v1/forum/:forumId/threadcount`
const SUBSCRIBER_COUNT_URL = `${REPO_ORIGIN}/repo/v1/subscription/subscribers/count`
const THREAD_URL = `${REPO_ORIGIN}/repo/v1/thread/:id`

const getPath = ({ threadId, replyId }: DiscussionLocation) => {
  const search = new URLSearchParams({
    ...(threadId && { threadId }),
    ...(replyId && { replyId }),
  }).toString()
  return search ? `/forum?${search}` : '/forum'
}

function threadPage(
  threads: DiscussionThreadBundle[],
): PaginatedResults<DiscussionThreadBundle> {
  return { results: threads, totalNumberOfResults: threads.length }
}

/** Serves the forum's threads per filter; returns how many thread-list requests were made since */
function serveThreads(
  byFilter: Partial<Record<DiscussionFilter, DiscussionThreadBundle[]>>,
) {
  let requestCount = 0
  server.use(
    http.get(FORUM_THREADS_URL, ({ request }) => {
      requestCount++
      const filter = new URL(request.url).searchParams.get(
        'filter',
      ) as DiscussionFilter
      return HttpResponse.json(threadPage(byFilter[filter] ?? []))
    }),
  )
  return () => requestCount
}

function serveThreadCount(count: () => number) {
  server.use(
    http.get(THREAD_COUNT_URL, () => HttpResponse.json({ count: count() })),
  )
}

/** The forum at the location the router's path names, as a host renders it */
function ForumAtPath({ showDeletedThreads }: { showDeletedThreads?: boolean }) {
  const [searchParams] = useSearchParams()
  return (
    <DiscussionForum
      forumId={MOCK_FORUM_ID}
      projectId={mockProject.id}
      location={{
        threadId: searchParams.get('threadId') ?? undefined,
        replyId: searchParams.get('replyId') ?? undefined,
      }}
      getPath={getPath}
      showDeletedThreads={showDeletedThreads}
    />
  )
}

function HostTitle({ title }: { title?: string }) {
  useDocumentMetadata({ title })
  return null
}

/** The path the router is at, so tests can see where the forum navigated */
function CurrentPath() {
  const { pathname, search } = useLocation()
  return <output aria-label="current path">{pathname + search}</output>
}

function renderForum(
  options: {
    location?: DiscussionLocation
    showDeletedThreads?: boolean
    isSignedIn?: boolean
    /** A title the host gives the page, as EntityPage does */
    hostTitle?: string
  } = {},
) {
  const {
    location = {},
    showDeletedThreads,
    isSignedIn = true,
    hostTitle,
  } = options
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    isSignedIn ? {} : { isAuthenticated: false },
  )
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <HostTitle title={hostTitle} />
            <ForumAtPath showDeletedThreads={showDeletedThreads} />
            <CurrentPath />
          </>
        ),
      },
    ],
    { initialEntries: [getPath(location)] },
  )
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { queryClient, user: userEvent.setup() }
}

const currentPath = () => screen.getByRole('status', { name: 'current path' })

async function expectPath(path: string) {
  await waitFor(() => expect(currentPath().textContent).toBe(path))
}

/** Renders the list, then has another user add a thread, so the list says it is out of date */
async function renderOutOfDateList() {
  let count = 1
  serveThreadCount(() => count)
  const rendered = renderForum()
  await screen.findByText(mockDiscussionThreadBundle.title)
  count = 2
  await rendered.queryClient.refetchQueries({ type: 'active' })
  await screen.findByText(OUT_OF_DATE_TEXT)
  return rendered
}

describe('DiscussionForum', () => {
  beforeEach(() => {
    rendersRealChildren = false
    serveThreads({
      [DiscussionFilter.EXCLUDE_DELETED]: [mockDiscussionThreadBundle],
      [DiscussionFilter.DELETED_ONLY]: [mockDeletedDiscussionThreadBundle],
    })
    serveThreadCount(() => 1)
    server.use(
      http.post(SUBSCRIBER_COUNT_URL, () => HttpResponse.json({ count: 1 })),
    )
  })

  it('lists the threads and opens a thread at its path', async () => {
    renderForum()

    screen.getByRole('heading', { name: DISCUSSION_HEADING })
    expect(
      screen.queryByRole('link', { name: SHOW_ALL_THREADS_TEXT }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      await screen.findByText(mockDiscussionThreadBundle.title),
    )
    await expectPath(getPath({ threadId: mockDiscussionThreadBundle.id }))
    expect(
      screen.queryByRole('heading', { name: DELETED_THREADS_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('lists the deleted threads too when asked to', async () => {
    renderForum({ showDeletedThreads: true })

    screen.getByRole('heading', { name: DELETED_THREADS_TITLE })
    await screen.findByText(mockDeletedDiscussionThreadBundle.title)
    await screen.findByText(mockDiscussionThreadBundle.title)
  })

  describe('in an empty forum', () => {
    beforeEach(() => {
      serveThreads({})
    })

    it('shows the default thread, as if just posted', async () => {
      const defaultThread: DiscussionThreadBundle = {
        ...mockDiscussionThreadBundle,
        id: DEFAULT_FORUM_THREAD_ID,
        title: 'Welcome to the forum',
        createdOn: '2015-01-01T00:00:00.000Z',
      }
      server.use(
        http.get(THREAD_URL, ({ params }) =>
          params.id === DEFAULT_FORUM_THREAD_ID
            ? HttpResponse.json(defaultThread)
            : HttpResponse.json({ reason: 'not found' }, { status: 404 }),
        ),
      )
      renderForum()

      await screen.findByRole('heading', { name: defaultThread.title })
      screen.getByText('posted a few seconds ago')
      expect(screen.queryByText(EMPTY_FORUM_TEXT)).not.toBeInTheDocument()
    })

    it('says the forum is empty when the default thread cannot be loaded', async () => {
      server.use(
        http.get(THREAD_URL, () =>
          HttpResponse.json({ reason: 'not found' }, { status: 404 }),
        ),
      )
      renderForum()

      await screen.findByText(EMPTY_FORUM_TEXT)
    })
  })

  describe('in the thread view', () => {
    it("passes the location's reply to the thread", () => {
      renderForum({ location: { threadId: '5', replyId: '9' } })

      expect(screen.getByTestId('DiscussionThread')).toHaveTextContent('5 9')
    })

    it("goes to the thread's path for Show all replies", async () => {
      const { user } = renderForum({
        location: { threadId: '5', replyId: '9' },
      })

      await user.click(screen.getByText('show all replies'))

      await expectPath(getPath({ threadId: '5' }))
    })

    it('goes to the list when the thread is deleted or restored', async () => {
      const { user } = renderForum({ location: { threadId: '5' } })

      await user.click(screen.getByText('delete thread'))

      await expectPath(getPath({}))
    })

    it('shows only the heading and a link back to the list above the thread', async () => {
      const { user, queryClient } = renderForum({ location: { threadId: '5' } })

      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
      screen.getByRole('heading', { name: DISCUSSION_HEADING })
      expect(screen.queryByRole('button', { name: FOLLOW_TEXT })).toBeNull()
      expect(screen.queryByRole('button', { name: NEW_THREAD_TEXT })).toBeNull()
      expect(screen.queryByText('show search results')).toBeNull()
      expect(
        screen.queryByRole('button', { name: new RegExp(FOLLOWERS_TITLE) }),
      ).toBeNull()
      await user.click(
        screen.getByRole('link', { name: SHOW_ALL_THREADS_TEXT }),
      )
      await expectPath(getPath({}))
    })
  })

  describe("links through the host's getPath", () => {
    beforeEach(() => {
      rendersRealChildren = true
    })

    it("titles the page by the shown thread's title, over its host's title", async () => {
      renderForum({
        location: { threadId: mockDiscussionThreadBundle.id },
        hostTitle: 'Project - syn1 - Discussion',
      })

      await waitFor(() =>
        expect(document.title).toBe(mockDiscussionThreadBundle.title),
      )
    })

    it('copies the URL of a reply', async () => {
      const { user } = renderForum({
        location: {
          threadId: mockDiscussionThreadBundle.id,
          replyId: mockDiscussionReplyBundle2.id,
        },
      })

      await user.click(
        await screen.findByRole('button', { name: 'Copy link to this reply' }),
      )

      await waitFor(async () =>
        expect(await navigator.clipboard.readText()).toBe(
          window.location.origin +
            getPath({
              threadId: mockDiscussionThreadBundle.id,
              replyId: mockDiscussionReplyBundle2.id,
            }),
        ),
      )
    })

    it('links the search results', async () => {
      const { user } = renderForum()

      await user.type(
        screen.getByRole('searchbox', { name: 'Search discussions' }),
        `${mockDiscussionThreadBundle.title}{Enter}`,
      )

      expect(
        await screen.findByRole('link', {
          name: mockDiscussionThreadBundle.title,
        }),
      ).toHaveAttribute(
        'href',
        getPath({ threadId: mockDiscussionThreadBundle.id }),
      )
    })

    it('shows the list again after a search result is followed back to it', async () => {
      const { user } = renderForum()

      await user.type(
        screen.getByRole('searchbox', { name: 'Search discussions' }),
        `${mockDiscussionThreadBundle.title}{Enter}`,
      )
      await user.click(
        await screen.findByRole('link', {
          name: mockDiscussionThreadBundle.title,
        }),
      )
      await user.click(
        await screen.findByRole('link', { name: SHOW_ALL_THREADS_TEXT }),
      )

      await expectPath(getPath({}))
      await screen.findByRole('button', { name: NEW_THREAD_TEXT })
      screen.getByRole('heading', { name: DISCUSSION_HEADING })
      await screen.findByText(mockDiscussionThreadBundle.title)
    })
  })

  it('hides its other controls while search results show', async () => {
    renderForum()
    await screen.findByText(mockDiscussionThreadBundle.title)

    await userEvent.click(screen.getByText('show search results'))

    expect(
      screen.queryByRole('heading', { name: DISCUSSION_HEADING }),
    ).toBeNull()
    expect(screen.queryByRole('button', { name: FOLLOW_TEXT })).toBeNull()
    expect(screen.queryByRole('button', { name: NEW_THREAD_TEXT })).toBeNull()
    expect(screen.queryByText(mockDiscussionThreadBundle.title)).toBeNull()
  })

  it('follows and unfollows the forum', async () => {
    renderForum()

    const follow = await screen.findByRole('button', { name: FOLLOW_TEXT })
    await waitFor(() => expect(follow).toBeEnabled())
    await userEvent.click(follow)
    const unfollow = await screen.findByRole('button', { name: UNFOLLOW_TEXT })
    await waitFor(() => expect(unfollow).toBeEnabled())
    await userEvent.click(unfollow)
    await screen.findByRole('button', { name: FOLLOW_TEXT })
  })

  it('shows the forum followers', async () => {
    renderForum()

    await screen.findByRole('button', { name: `${FOLLOWERS_TITLE} (1)` })
  })

  it.each([FOLLOW_TEXT, NEW_THREAD_TEXT])(
    'asks an anonymous user to sign in to %s',
    async buttonName => {
      renderForum({ isSignedIn: false })

      await userEvent.click(
        await screen.findByRole('button', { name: buttonName }),
      )

      await screen.findByRole('dialog', { name: SIGN_IN_REQUIRED_TITLE })
      expect(
        screen.queryByRole('dialog', { name: 'thread editor' }),
      ).not.toBeInTheDocument()
    },
  )

  it('creating a thread clears the out-of-date note without loading the list again', async () => {
    const threadListRequests = serveThreads({
      [DiscussionFilter.EXCLUDE_DELETED]: [mockDiscussionThreadBundle],
    })
    const { user } = await renderOutOfDateList()
    const requestsBeforeSaving = threadListRequests()

    await user.click(screen.getByRole('button', { name: NEW_THREAD_TEXT }))
    await user.click(
      within(
        await screen.findByRole('dialog', { name: 'thread editor' }),
      ).getByText('save thread'),
    )

    await waitFor(() =>
      expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole('dialog', { name: 'thread editor' })).toBeNull()
    expect(threadListRequests()).toBe(requestsBeforeSaving)
  })

  it('cancelling the new thread editor leaves the list as it is', async () => {
    const threadListRequests = serveThreads({
      [DiscussionFilter.EXCLUDE_DELETED]: [mockDiscussionThreadBundle],
    })
    const { user } = await renderOutOfDateList()
    const requestsBeforeCancelling = threadListRequests()

    await user.click(screen.getByRole('button', { name: NEW_THREAD_TEXT }))
    await user.click(
      within(
        await screen.findByRole('dialog', { name: 'thread editor' }),
      ).getByText('cancel editor'),
    )

    expect(screen.queryByRole('dialog', { name: 'thread editor' })).toBeNull()
    screen.getByText(OUT_OF_DATE_TEXT)
    expect(threadListRequests()).toBe(requestsBeforeCancelling)
  })

  it('says when the thread count changes, and refreshes the list', async () => {
    const { user } = await renderOutOfDateList()

    const newThread = {
      ...mockDiscussionThreadBundle,
      id: '1000',
      title: 'A new thread',
    }
    serveThreads({
      [DiscussionFilter.EXCLUDE_DELETED]: [
        newThread,
        mockDiscussionThreadBundle,
      ],
    })
    await user.click(screen.getByRole('button', { name: REFRESH_TEXT }))

    await screen.findByText(newThread.title)
    await waitFor(() =>
      expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument(),
    )
  })
})
