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
import { useGetForumThreadsInfinite } from './useForum'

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
