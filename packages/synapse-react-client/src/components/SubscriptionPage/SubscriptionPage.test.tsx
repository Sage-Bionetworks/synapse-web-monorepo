import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  Subscription,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SubscriptionPage, SynapseClient } from '../../index'
import {
  mockDiscussionThreadBundles,
  mockForums,
} from '@/mocks/discussion/mock_discussion'
import {
  forumSubscriptions,
  threadSubscriptions,
} from '@/mocks/mockSubscription'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'

function setUp() {
  const user = userEvent.setup()
  let component
  act(() => {
    component = render(<SubscriptionPage />, { wrapper: createWrapper() })
  })
  const forumsTab = screen.getByRole('tab', { name: 'Project Forums' })
  const threadsTab = screen.getByRole('tab', { name: 'Threads' })
  const sortMenuButton = screen.getByRole('button', {
    name: /(Date Posted)|(Most Recent)/,
  })
  return { user, component, forumsTab, threadsTab, sortMenuButton }
}

/**
 * The subscriptions on the first page of the default "Date Posted" sort, in the order the mocked repository returns
 * them (newest first)
 */
function getFirstPage(subscriptions: Subscription[], pageSize: number) {
  return subscriptions
    .toSorted(
      (a, b) =>
        new Date(b.createdOn).getTime() - new Date(a.createdOn).getTime(),
    )
    .slice(0, pageSize)
}

async function getLinkedPaths(expectedCount: number) {
  await waitFor(() =>
    expect(screen.getAllByRole('link')).toHaveLength(expectedCount),
  )
  return screen
    .getAllByRole('link')
    .map(link => link.getAttribute('href') ?? '')
    .toSorted()
}

describe('SubscriptionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("links each followed forum to its project's Discussion tab", async () => {
    setUp()

    const rows = await screen.findAllByRole('button', { name: 'Unfollow' })
    const expectedPaths = getFirstPage(forumSubscriptions, rows.length)
      .map(subscription => {
        const forum = mockForums.find(f => f.id === subscription.objectId)!
        return getDiscussionPath(forum.projectId)
      })
      .toSorted()

    expect(await getLinkedPaths(rows.length)).toEqual(expectedPaths)
  })

  it('links each followed thread to the thread in its Discussion tab', async () => {
    const { user, threadsTab } = setUp()
    await user.click(threadsTab)

    const rows = await screen.findAllByRole('button', { name: 'Unfollow' })
    const expectedPaths = getFirstPage(threadSubscriptions, rows.length)
      .map(subscription => {
        const thread = mockDiscussionThreadBundles.find(
          t => t.id === subscription.objectId,
        )!
        return getDiscussionPath(thread.projectId, { threadId: thread.id })
      })
      .toSorted()

    expect(await getLinkedPaths(rows.length)).toEqual(expectedPaths)
  })

  it('Fetches forum subscriptions', async () => {
    const getSubscriptionsSpy = vi.spyOn(SynapseClient, 'getAllSubscriptions')

    const { forumsTab, threadsTab } = setUp()

    expect(forumsTab).toHaveAttribute('aria-selected', 'true')
    expect(threadsTab).toHaveAttribute('aria-selected', 'false')

    await screen.findAllByRole('button', {
      name: 'Unfollow',
    })

    expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      undefined,
      expect.objectContaining({
        objectType: SubscriptionObjectType.FORUM,
      }),
    )
  })

  it('Fetches thread subscriptions', async () => {
    const getSubscriptionsSpy = vi.spyOn(SynapseClient, 'getAllSubscriptions')

    const { user, forumsTab, threadsTab } = setUp()

    await user.click(threadsTab)

    expect(forumsTab).toHaveAttribute('aria-selected', 'false')
    expect(threadsTab).toHaveAttribute('aria-selected', 'true')

    await screen.findAllByRole('button', {
      name: 'Unfollow',
    })

    expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      undefined,
      expect.objectContaining({
        objectType: SubscriptionObjectType.THREAD,
      }),
    )
  })

  it('Loads more on click', async () => {
    const getSubscriptionsSpy = vi.spyOn(SynapseClient, 'getAllSubscriptions')

    const { user, forumsTab, threadsTab } = setUp()

    expect(forumsTab).toHaveAttribute('aria-selected', 'true')
    expect(threadsTab).toHaveAttribute('aria-selected', 'false')

    const unfollowButtonsPage1 = await screen.findAllByRole('button', {
      name: 'Unfollow',
    })

    expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      undefined,
      expect.objectContaining({
        objectType: SubscriptionObjectType.FORUM,
      }),
    )

    const loadMoreButton = await screen.findByRole('button', {
      name: 'Load More',
    })
    await user.click(loadMoreButton)

    await waitFor(async () => {
      // Verify more data was loaded
      expect(
        (
          await screen.findAllByRole('button', {
            name: 'Unfollow',
          })
        ).length,
      ).toBeGreaterThan(unfollowButtonsPage1.length)
      // Verify API client was called with offset
      expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        unfollowButtonsPage1.length,
        expect.objectContaining({
          objectType: SubscriptionObjectType.FORUM,
        }),
      )
    })
  })

  it('Handles changing the sort', async () => {
    const getSubscriptionsSpy = vi.spyOn(SynapseClient, 'getAllSubscriptions')

    const { user, sortMenuButton } = setUp()

    // Default sort is "ASC" a.k.a. "Date Posted"
    within(sortMenuButton).getByText('Date Posted')

    await waitFor(() => {
      expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        undefined,
        expect.objectContaining({
          objectType: SubscriptionObjectType.FORUM,
          sortDirection: 'ASC',
        }),
      )
    })

    // Change sort to "DESC" a.k.a. "Most Recent"
    await user.click(sortMenuButton)
    const sortOptionMenu = await screen.findByRole('menu')
    const descOption = within(sortOptionMenu).getByRole('menuitem', {
      name: 'Most Recent',
    })
    await user.click(descOption)

    await waitFor(() => {
      expect(getSubscriptionsSpy).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        undefined,
        expect.objectContaining({
          objectType: SubscriptionObjectType.FORUM,
          sortDirection: 'DESC',
        }),
      )
    })
  })

  it('Handles unsubscribing from a thread', async () => {
    const deleteSubscriptionSpy = vi.spyOn(SynapseClient, 'deleteSubscription')

    const { user } = setUp()

    const unfollowButtons = await screen.findAllByRole('button', {
      name: 'Unfollow',
    })

    // Unsubscribe to the first item
    expect(deleteSubscriptionSpy).not.toHaveBeenCalled()
    await user.click(unfollowButtons[0])
    // update mock to return unsubscribed
    expect(deleteSubscriptionSpy).toHaveBeenCalled()
  })
})
