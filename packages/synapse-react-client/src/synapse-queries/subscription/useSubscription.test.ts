import { mockDiscussionThreadBundle } from '@/mocks/discussion/mock_discussion'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { SubscriptionObjectType, Topic } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useGetSubscriberCount,
  useGetSubscribersInfinite,
  useGetSubscription,
  usePostSubscription,
} from './useSubscription'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TOPIC: Topic = {
  objectId: mockDiscussionThreadBundle.id,
  objectType: SubscriptionObjectType.THREAD,
}

describe('useGetSubscription', () => {
  it('does not request the subscription of an anonymous user', async () => {
    const requested = vi.fn()
    const onRequestStart = ({ request }: { request: Request }) => {
      if (request.url.endsWith('/subscription/list')) {
        requested()
      }
    }
    server.events.on('request:start', onRequestStart)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
    })

    const { result } = renderHook(
      () => useGetSubscription(TOPIC.objectId, TOPIC.objectType),
      { wrapper: createWrapper({ isAuthenticated: false }) },
    )

    await new Promise(resolve => setTimeout(resolve, 50))
    expect(result.current.fetchStatus).toBe('idle')
    expect(requested).not.toHaveBeenCalled()
  })

  it('gets the subscription of a signed-in user', async () => {
    const { result } = renderHook(
      () => useGetSubscription(TOPIC.objectId, TOPIC.objectType),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toMatchObject(TOPIC)
  })
})

describe('useGetSubscriberCount', () => {
  it('counts the subscribers, and counts again after a subscription', async () => {
    const { result } = renderHook(
      () => ({
        count: useGetSubscriberCount(TOPIC),
        subscribe: usePostSubscription(),
      }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.count.data).toBe(1))

    await act(() => result.current.subscribe.mutateAsync(TOPIC))

    await waitFor(() => expect(result.current.count.data).toBe(2))
  })
})

describe('useGetSubscribersInfinite', () => {
  it('pages through the subscribers by nextPageToken', async () => {
    const pages: Record<
      string,
      { subscribers: string[]; nextPageToken?: string }
    > = {
      first: { subscribers: ['1', '2'], nextPageToken: 'second' },
      second: { subscribers: ['3'] },
    }
    server.use(
      http.post(`${REPO}/subscription/subscribers`, ({ request }) => {
        const token =
          new URL(request.url).searchParams.get('nextPageToken') ?? 'first'
        return HttpResponse.json(pages[token])
      }),
    )
    const { result } = renderHook(() => useGetSubscribersInfinite(TOPIC), {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(true)

    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.hasNextPage).toBe(false))
    expect(
      result.current.data!.pages.flatMap(page => page.subscribers),
    ).toEqual(['1', '2', '3'])
  })
})
