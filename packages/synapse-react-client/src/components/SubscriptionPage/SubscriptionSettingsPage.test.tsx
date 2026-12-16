import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  mockDiscussionThreadBundles,
  mockForums,
} from '@/mocks/discussion/mock_discussion'
import { mockProjects } from '@/mocks/entity'
import {
  forumSubscriptions,
  threadSubscriptions,
} from '@/mocks/mockSubscription'
import { MOCK_SUBSCRIPTION_NOT_FOUND_REASON } from '@/mocks/msw/handlers/subscriptionHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FORUM, THREAD_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import {
  getSubscriptionPath,
  parseSubscriptionPlaceToken,
} from '@/utils/places/SubscriptionPlaceToken'
import { SubscriptionObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  DataRouter,
  RouterProvider,
  useLocation,
} from 'react-router'
import SubscriptionSettingsPage, {
  FOLLOWED_TOAST_TEXT,
  FOLLOWING_HELP_TEXT,
  FOLLOWING_LABEL,
  getUnknownTopicTypeText,
  MISSING_PARAMETERS_TEXT,
  NOT_FOLLOWING_HELP_TEXT,
  NOT_FOLLOWING_LABEL,
  NOTIFICATION_SETTINGS_TITLE,
  UNFOLLOWED_TOAST_TEXT,
} from './SubscriptionSettingsPage'
import { DATA_ACCESS_SUBMISSION_TOPIC_NAME } from './useSubscriptionTopic'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const SUBSCRIPTION_PATH = '/repo/v1/subscription'
const FAILURE_REASON = 'The repository failed.'
const failure = () =>
  HttpResponse.json({ reason: FAILURE_REASON }, { status: 500 })

const forumSubscription = forumSubscriptions[0]
const forum = mockForums.find(f => f.id === forumSubscription.objectId)!
const forumProject = mockProjects.find(p => p.id === forum.projectId)!
const threadSubscription = threadSubscriptions[0]
const thread = mockDiscussionThreadBundles.find(
  t => t.id === threadSubscription.objectId,
)!

let router: DataRouter

/** Shows the place in the URL, remounted for each token as the web client does */
function PlaceFromUrl() {
  const { token } = parsePlaceUrl(useLocation().pathname)!
  return (
    <SubscriptionSettingsPage
      key={token}
      place={parseSubscriptionPlaceToken(token)}
    />
  )
}

function renderPage(path: string) {
  router = createMemoryRouter([{ path: '*', element: <PlaceFromUrl /> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
}

async function expectReplacedWith(path: string) {
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
  expect(router.state.historyAction).toBe('REPLACE')
}

/** Asserts that the page neither told the user of a change nor replaced its place */
function expectNothingChanged(path: string) {
  expect(displayToast).not.toHaveBeenCalled()
  expect(router.state.location.pathname).toBe(path)
  expect(router.state.historyAction).toBe('POP')
}

/** The subscription requests the page sends */
function recordSubscriptionRequests() {
  const requests: Request[] = []
  const listener = ({ request }: { request: Request }) => {
    if (new URL(request.url).pathname.startsWith(SUBSCRIPTION_PATH)) {
      requests.push(request.clone())
    }
  }
  server.events.on('request:start', listener)
  onTestFinished(() => {
    server.events.removeListener('request:start', listener)
  })
  return requests
}

const toMethodAndPath = (requests: Request[]) =>
  requests.map(r => [r.method, new URL(r.url).pathname])

async function expectSelected(label: string) {
  await waitFor(() =>
    expect(screen.getByRole('radio', { name: label })).toBeChecked(),
  )
  expect(screen.getByRole('radio', { name: label })).toBeEnabled()
}

describe('SubscriptionSettingsPage', () => {
  beforeEach(() => {
    vi.mocked(displayToast).mockClear()
  })

  it('shows a followed forum by its project, linked to its discussion, from the one subscription request', async () => {
    const requests = recordSubscriptionRequests()
    renderPage(
      getSubscriptionPath({ subscriptionId: forumSubscription.subscriptionId }),
    )

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: NOTIFICATION_SETTINGS_TITLE,
      }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: forumProject.name }),
    ).toHaveAttribute('href', getDiscussionPath(forum.projectId))
    await expectSelected(FOLLOWING_LABEL)
    expect(
      screen.getByRole('radio', { name: FOLLOWING_LABEL }),
    ).toHaveAccessibleDescription(FOLLOWING_HELP_TEXT)
    expect(
      screen.getByRole('radio', { name: NOT_FOLLOWING_LABEL }),
    ).toHaveAccessibleDescription(NOT_FOLLOWING_HELP_TEXT)
    expect(toMethodAndPath(requests)).toEqual([
      ['GET', `${SUBSCRIPTION_PATH}/${forumSubscription.subscriptionId}`],
    ])
  })

  it('shows a followed thread by its title, linked to the thread', async () => {
    renderPage(
      getSubscriptionPath({
        subscriptionId: threadSubscription.subscriptionId,
      }),
    )

    expect(
      await screen.findByRole('link', { name: thread.title }),
    ).toHaveAttribute(
      'href',
      getDiscussionPath(thread.projectId, { threadId: thread.id }),
    )
    await expectSelected(FOLLOWING_LABEL)
  })

  it.each([
    SubscriptionObjectType.DATA_ACCESS_SUBMISSION,
    SubscriptionObjectType.DATA_ACCESS_SUBMISSION_STATUS,
  ])('shows a %s topic as Notifications, with no link', async objectType => {
    renderPage(getSubscriptionPath({ topic: { objectId: '7001', objectType } }))

    expect(
      await screen.findByText(DATA_ACCESS_SUBMISSION_TOPIC_NAME),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    await expectSelected(NOT_FOLLOWING_LABEL)
  })

  it('shows that the user follows a topic they already follow, whatever the case of its type', async () => {
    const followedForum = forumSubscriptions[1]
    renderPage(
      `/Subscription:objectID=${followedForum.objectId}&objectType=forum`,
    )

    await waitFor(() =>
      expect(
        screen.getByRole('radio', { name: FOLLOWING_LABEL }),
      ).toBeChecked(),
    )
  })

  it('follows the topic, then names the new subscription in the URL without getting it again', async () => {
    const user = userEvent.setup()
    const requests = recordSubscriptionRequests()
    const topic = {
      objectId: '7002',
      objectType: SubscriptionObjectType.DATA_ACCESS_SUBMISSION,
    }
    renderPage(getSubscriptionPath({ topic }))
    await expectSelected(NOT_FOLLOWING_LABEL)

    await user.click(screen.getByRole('radio', { name: FOLLOWING_LABEL }))

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(FOLLOWED_TOAST_TEXT, 'info'),
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(
        /^\/Subscription:subscriptionID=\d+$/,
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')
    await expectSelected(FOLLOWING_LABEL)
    expect(toMethodAndPath(requests)).toEqual([
      ['POST', `${SUBSCRIPTION_PATH}/list`],
      ['POST', SUBSCRIPTION_PATH],
      ['POST', `${SUBSCRIPTION_PATH}/list`],
    ])
    expect(await requests[1].json()).toEqual(topic)
  })

  it('stops following the topic, then names the topic in the URL', async () => {
    const user = userEvent.setup()
    const requests = recordSubscriptionRequests()
    const unfollowed = threadSubscriptions[1]
    renderPage(
      getSubscriptionPath({ subscriptionId: unfollowed.subscriptionId }),
    )
    await expectSelected(FOLLOWING_LABEL)

    await user.click(screen.getByRole('radio', { name: NOT_FOLLOWING_LABEL }))

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(UNFOLLOWED_TOAST_TEXT, 'info'),
    )
    await expectReplacedWith(
      `/Subscription:objectID=${unfollowed.objectId}&objectType=THREAD`,
    )
    await expectSelected(NOT_FOLLOWING_LABEL)
    expect(toMethodAndPath(requests)).toEqual([
      ['GET', `${SUBSCRIPTION_PATH}/${unfollowed.subscriptionId}`],
      ['DELETE', `${SUBSCRIPTION_PATH}/${unfollowed.subscriptionId}`],
      ['POST', `${SUBSCRIPTION_PATH}/list`],
    ])
  })

  it('offers no choice, and changes nothing, when whether the user follows the topic fails to load', async () => {
    server.use(http.post(`${REPO_ORIGIN}${SUBSCRIPTION_PATH}/list`, failure))
    const requests = recordSubscriptionRequests()
    const path = getSubscriptionPath({
      topic: {
        objectId: '7004',
        objectType: SubscriptionObjectType.DATA_ACCESS_SUBMISSION,
      },
    })
    renderPage(path)

    expect(await screen.findByText(FAILURE_REASON)).toBeInTheDocument()
    for (const label of [FOLLOWING_LABEL, NOT_FOLLOWING_LABEL]) {
      expect(screen.getByRole('radio', { name: label })).toBeDisabled()
      expect(screen.getByRole('radio', { name: label })).not.toBeChecked()
    }

    expect(toMethodAndPath(requests)).toEqual([
      ['POST', `${SUBSCRIPTION_PATH}/list`],
    ])
    expectNothingChanged(path)
  })

  it('shows why following the topic failed, and changes nothing', async () => {
    server.use(http.post(`${REPO_ORIGIN}${SUBSCRIPTION_PATH}`, failure))
    const user = userEvent.setup()
    const path = getSubscriptionPath({
      topic: {
        objectId: '7005',
        objectType: SubscriptionObjectType.DATA_ACCESS_SUBMISSION,
      },
    })
    renderPage(path)
    await expectSelected(NOT_FOLLOWING_LABEL)

    await user.click(screen.getByRole('radio', { name: FOLLOWING_LABEL }))

    expect(await screen.findByText(FAILURE_REASON)).toBeInTheDocument()
    expectNothingChanged(path)
  })

  it('shows why no longer following the topic failed, and changes nothing', async () => {
    server.use(http.delete(`${REPO_ORIGIN}${SUBSCRIPTION_PATH}/:id`, failure))
    const user = userEvent.setup()
    const path = getSubscriptionPath({
      subscriptionId: threadSubscription.subscriptionId,
    })
    renderPage(path)
    await expectSelected(FOLLOWING_LABEL)

    await user.click(screen.getByRole('radio', { name: NOT_FOLLOWING_LABEL }))

    expect(await screen.findByText(FAILURE_REASON)).toBeInTheDocument()
    expectNothingChanged(path)
  })

  it.each([
    ['thread', threadSubscription, THREAD_ID(thread.id)],
    ['forum', forumSubscription, `${FORUM}/${forum.id}`],
  ])(
    'shows why the followed %s failed to load',
    async (_, subscription, topicPath) => {
      server.use(http.get(`${REPO_ORIGIN}${topicPath}`, failure))
      const path = getSubscriptionPath({
        subscriptionId: subscription.subscriptionId,
      })
      renderPage(path)

      expect(await screen.findByText(FAILURE_REASON)).toBeInTheDocument()
      expectNothingChanged(path)
    },
  )

  it.each([
    [
      'names neither a subscription nor a topic',
      '/Subscription:default',
      MISSING_PARAMETERS_TEXT,
    ],
    [
      'names a topic of an unknown type',
      '/Subscription:objectID=7003&objectType=ENTITY',
      getUnknownTopicTypeText('ENTITY'),
    ],
    [
      'names a subscription that does not exist',
      '/Subscription:subscriptionID=99999999',
      MOCK_SUBSCRIPTION_NOT_FOUND_REASON,
    ],
  ])(
    'shows an error and no choice when the place %s',
    async (_, path, text) => {
      renderPage(path)

      expect(await screen.findByText(text)).toBeInTheDocument()
      expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    },
  )
})
