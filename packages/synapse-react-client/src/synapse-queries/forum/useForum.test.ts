import {
  MOCK_FORUM_ID,
  mockDeletedDiscussionThreadBundle,
  mockDiscussionThreadBundle,
  mockDiscussionThreadBundle2,
} from '@/mocks/discussion/mock_discussion'
import { resetDiscussionMockData } from '@/mocks/msw/handlers/discussionHandlers'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  DiscussionFilter,
  DiscussionThreadOrder,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import {
  THREAD_COUNT_POLL_INTERVAL_MS,
  useGetForumThreadCount,
  useGetForumThreadsInfinite,
  useSearchForumInfinite,
} from './useForum'

afterEach(() => {
  resetDiscussionMockData()
})

function renderThreadList(filter: DiscussionFilter) {
  return renderHook(
    () =>
      useGetForumThreadsInfinite(
        MOCK_FORUM_ID,
        20,
        DiscussionThreadOrder.PINNED_AND_LAST_ACTIVITY,
        false,
        filter,
      ),
    { wrapper: createWrapper() },
  )
}

describe('useGetForumThreadsInfinite', () => {
  it('lists only the deleted threads with DELETED_ONLY', async () => {
    const { result } = renderThreadList(DiscussionFilter.DELETED_ONLY)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].results.map(t => t.id)).toEqual([
      mockDeletedDiscussionThreadBundle.id,
    ])
  })

  it('lists only the threads that are not deleted with EXCLUDE_DELETED', async () => {
    const { result } = renderThreadList(DiscussionFilter.EXCLUDE_DELETED)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].results.map(t => t.id)).toEqual([
      mockDiscussionThreadBundle.id,
      mockDiscussionThreadBundle2.id,
    ])
  })
})

describe('useGetForumThreadCount', () => {
  it.each([
    [DiscussionFilter.NO_FILTER, 3],
    [DiscussionFilter.EXCLUDE_DELETED, 2],
    [DiscussionFilter.DELETED_ONLY, 1],
  ])('counts the threads matching %s', async (filter, expected) => {
    const { result } = renderHook(
      () => useGetForumThreadCount(MOCK_FORUM_ID, filter),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBe(expected))
  })

  it('checks the count again after the poll interval', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    const { result } = renderHook(
      () => useGetForumThreadCount(MOCK_FORUM_ID, DiscussionFilter.NO_FILTER),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBe(3))
    const firstUpdate = result.current.dataUpdatedAt

    await vi.advanceTimersByTimeAsync(THREAD_COUNT_POLL_INTERVAL_MS)

    await waitFor(() =>
      expect(result.current.dataUpdatedAt).toBeGreaterThan(firstUpdate),
    )
  })
})

describe('useSearchForumInfinite', () => {
  it('finds the threads whose title matches', async () => {
    const { result } = renderHook(
      () =>
        useSearchForumInfinite(MOCK_FORUM_ID, {
          searchString: mockDiscussionThreadBundle2.title,
        }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].matches).toEqual([
      { forumId: MOCK_FORUM_ID, threadId: mockDiscussionThreadBundle2.id },
    ])
  })
})
