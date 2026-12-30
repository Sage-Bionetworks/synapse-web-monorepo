import {
  getMockDiscussionMessage,
  mockDeletedDiscussionReplyBundle,
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import { resetDiscussionMockData } from '@/mocks/msw/handlers/discussionHandlers'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  DiscussionFilter,
  DiscussionReplyOrder,
} from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import {
  REPLY_COUNT_POLL_INTERVAL_MS,
  useDeleteReply,
  useGetRepliesInfinite,
  useGetReply,
  useGetReplyBundle,
  useGetThreadReplyCount,
  usePostReply,
} from './useReply'

const THREAD_ID = mockDiscussionThreadBundle.id

afterEach(() => {
  resetDiscussionMockData()
})

function renderReplies(ascending: boolean, filter: DiscussionFilter) {
  return renderHook(
    () =>
      useGetRepliesInfinite(
        THREAD_ID,
        ascending,
        20,
        DiscussionReplyOrder.CREATED_ON,
        filter,
      ),
    { wrapper: createWrapper() },
  )
}

describe('useGetRepliesInfinite', () => {
  it('lists the replies that are not deleted, oldest first', async () => {
    const { result } = renderReplies(true, DiscussionFilter.EXCLUDE_DELETED)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].results.map(r => r.id)).toEqual([
      mockDiscussionReplyBundle.id,
      mockDiscussionReplyBundle2.id,
    ])
  })

  it('lists every reply newest first', async () => {
    const { result } = renderReplies(false, DiscussionFilter.NO_FILTER)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.pages[0].results.map(r => r.id)).toEqual([
      mockDeletedDiscussionReplyBundle.id,
      mockDiscussionReplyBundle2.id,
      mockDiscussionReplyBundle.id,
    ])
  })
})

describe('useGetReplyBundle', () => {
  it('gets the reply', async () => {
    const { result } = renderHook(
      () => useGetReplyBundle(THREAD_ID, mockDiscussionReplyBundle2.id),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.id).toBe(mockDiscussionReplyBundle2.id)
  })

  it('fails for a reply that does not exist', async () => {
    const { result } = renderHook(() => useGetReplyBundle(THREAD_ID, '404'), {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useGetThreadReplyCount', () => {
  it.each([
    [DiscussionFilter.NO_FILTER, 3],
    [DiscussionFilter.EXCLUDE_DELETED, 2],
    [DiscussionFilter.DELETED_ONLY, 1],
  ])('counts the replies matching %s', async (filter, expected) => {
    const { result } = renderHook(
      () => useGetThreadReplyCount(THREAD_ID, filter),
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
      () => useGetThreadReplyCount(THREAD_ID, DiscussionFilter.NO_FILTER),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBe(3))
    const firstUpdate = result.current.dataUpdatedAt

    await vi.advanceTimersByTimeAsync(REPLY_COUNT_POLL_INTERVAL_MS)

    await waitFor(() =>
      expect(result.current.dataUpdatedAt).toBeGreaterThan(firstUpdate),
    )
  })
})

describe('reply mutations', () => {
  it('posts a reply whose message is then served, and refreshes the replies', async () => {
    const { result } = renderHook(
      () => ({
        replies: useGetRepliesInfinite(
          THREAD_ID,
          true,
          20,
          DiscussionReplyOrder.CREATED_ON,
          DiscussionFilter.EXCLUDE_DELETED,
        ),
        postReply: usePostReply(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.replies.isSuccess).toBe(true))

    const newReply = await act(() =>
      result.current.postReply.mutateAsync({
        threadId: THREAD_ID,
        messageMarkdown: 'A new reply',
      }),
    )

    await waitFor(() =>
      expect(
        result.current.replies.data!.pages[0].results.map(r => r.id),
      ).toContain(newReply.id),
    )
    const { result: message } = renderHook(() => useGetReply(newReply), {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(message.current.data).toBe('A new reply'))
  })

  it('serves the fixture message of an existing reply', async () => {
    const { result } = renderHook(
      () => useGetReply(mockDiscussionReplyBundle2),
      { wrapper: createWrapper() },
    )
    await waitFor(() =>
      expect(result.current.data).toBe(
        getMockDiscussionMessage(mockDiscussionReplyBundle2.messageKey),
      ),
    )
  })

  it('deletes a reply, which drops it from the replies', async () => {
    const { result } = renderHook(
      () => ({
        replies: useGetRepliesInfinite(
          THREAD_ID,
          true,
          20,
          DiscussionReplyOrder.CREATED_ON,
          DiscussionFilter.EXCLUDE_DELETED,
        ),
        deleteReply: useDeleteReply(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.replies.isSuccess).toBe(true))

    await act(() =>
      result.current.deleteReply.mutateAsync({
        forumId: mockDiscussionThreadBundle.forumId,
        threadId: THREAD_ID,
        replyId: mockDiscussionReplyBundle.id,
      }),
    )

    await waitFor(() =>
      expect(
        result.current.replies.data!.pages[0].results.map(r => r.id),
      ).toEqual([mockDiscussionReplyBundle2.id]),
    )
  })

  it('deletes a reply, which refreshes that reply', async () => {
    const { result } = renderHook(
      () => ({
        reply: useGetReplyBundle(THREAD_ID, mockDiscussionReplyBundle.id),
        deleteReply: useDeleteReply(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.reply.isSuccess).toBe(true))
    expect(result.current.reply.data!.isDeleted).toBe(false)

    await act(() =>
      result.current.deleteReply.mutateAsync({
        forumId: mockDiscussionThreadBundle.forumId,
        threadId: THREAD_ID,
        replyId: mockDiscussionReplyBundle.id,
      }),
    )

    await waitFor(() => expect(result.current.reply.data!.isDeleted).toBe(true))
  })
})
