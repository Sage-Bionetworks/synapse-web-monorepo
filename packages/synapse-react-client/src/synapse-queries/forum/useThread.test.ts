import {
  mockDeletedDiscussionThreadBundle,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import { resetDiscussionMockData } from '@/mocks/msw/handlers/discussionHandlers'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { act, renderHook, waitFor } from '@testing-library/react'
import {
  useDeleteThread,
  useGetThreadBody,
  useGetThreadBundle,
  usePinThread,
  useRestoreThread,
  useUpdateThread,
} from './useThread'

afterEach(() => {
  resetDiscussionMockData()
})

function useThreadWithBody(threadId: string) {
  const { data: threadData } = useGetThreadBundle(threadId)
  const { data: threadBody } = useGetThreadBody(threadData, {
    enabled: !!threadData,
  })
  return { threadData, threadBody }
}

describe('useUpdateThread', () => {
  it('saves the title and the message, and the thread then shows both', async () => {
    const onSuccess = vi.fn()
    const { result } = renderHook(
      () => ({
        thread: useThreadWithBody(mockDiscussionThreadBundle.id),
        updateThread: useUpdateThread({ onSuccess }),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.thread.threadBody).toBeDefined())

    await act(() =>
      result.current.updateThread.mutateAsync({
        threadId: mockDiscussionThreadBundle.id,
        title: 'New title',
        messageMarkdown: 'New message',
      }),
    )

    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onSuccess.mock.calls[0][0]).toMatchObject({
      id: mockDiscussionThreadBundle.id,
      title: 'New title',
      isEdited: true,
    })
    await waitFor(() => {
      expect(result.current.thread.threadData?.title).toBe('New title')
      expect(result.current.thread.threadBody).toBe('New message')
    })
  })
})

describe('thread moderator mutations', () => {
  it('pins a thread', async () => {
    const { result } = renderHook(
      () => ({
        thread: useThreadWithBody(mockDiscussionThreadBundle.id),
        pinThread: usePinThread(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.thread.threadData).toBeDefined())

    await act(() =>
      result.current.pinThread.mutateAsync(mockDiscussionThreadBundle),
    )

    await waitFor(() =>
      expect(result.current.thread.threadData?.isPinned).toBe(true),
    )
  })

  it('deletes a thread', async () => {
    const { result } = renderHook(
      () => ({
        thread: useThreadWithBody(mockDiscussionThreadBundle.id),
        deleteThread: useDeleteThread(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.thread.threadData).toBeDefined())

    await act(() =>
      result.current.deleteThread.mutateAsync(mockDiscussionThreadBundle),
    )

    await waitFor(() =>
      expect(result.current.thread.threadData?.isDeleted).toBe(true),
    )
  })

  it('restores a deleted thread', async () => {
    const { result } = renderHook(
      () => ({
        thread: useThreadWithBody(mockDeletedDiscussionThreadBundle.id),
        restoreThread: useRestoreThread(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() =>
      expect(result.current.thread.threadData?.isDeleted).toBe(true),
    )

    await act(() =>
      result.current.restoreThread.mutateAsync(
        mockDeletedDiscussionThreadBundle,
      ),
    )

    await waitFor(() =>
      expect(result.current.thread.threadData?.isDeleted).toBe(false),
    )
  })
})
