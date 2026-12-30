import {
  Subscription as SubscriptionGenerated,
  SubscriberPagedResults as SubscriberPagedResultsGenerated,
} from '@sage-bionetworks/synapse-client'
import SynapseClient from '@/synapse-client'
import { SynapseClientError, useSynapseContext } from '@/utils'
import {
  Direction,
  SortByType,
  Subscription,
  SubscriptionObjectType,
  SubscriptionPagedResults,
  SubscriptionQuery,
  SubscriptionRequest,
  Topic,
} from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { isEmpty } from 'lodash-es'
import { useCallback } from 'react'

/**
 * The subscription with the ID; only its subscriber may read it. Its topic's subscription (`useGetSubscription`) is
 * cached too, since the subscriber follows that topic.
 */
export function useGetSubscriptionById(
  subscriptionId: string,
  options?: Partial<UseQueryOptions<SubscriptionGenerated, SynapseClientError>>,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getSubscriptionByIdQueryKey(subscriptionId),
    queryFn: async () => {
      const subscription =
        await synapseClient.subscriptionServicesClient.getRepoV1SubscriptionId({
          id: subscriptionId,
        })
      const topicSubscription = subscription as Subscription
      queryClient.setQueryData<Subscription | null>(
        keyFactory.getSubscriptionQueryKey(
          topicSubscription.objectId,
          topicSubscription.objectType,
        ),
        topicSubscription,
      )
      return subscription
    },
  })
}

/** The user's subscription to the topic, or null if they don't follow it; not fetched for anonymous users */
export function useGetSubscription(
  objectId: string,
  objectType: SubscriptionObjectType,
  options?: Partial<UseQueryOptions<Subscription | null, SynapseClientError>>,
) {
  const { accessToken, isAuthenticated, keyFactory } = useSynapseContext()
  const queryFn = async () => {
    const subscriptionRequest: SubscriptionRequest = {
      objectType: objectType,
      idList: [objectId],
      sortByType: SortByType.OBJECT_ID,
      sortDirection: Direction.ASC,
    }
    const subscriptionList = await SynapseClient.postSubscriptionList(
      accessToken,
      subscriptionRequest,
    )

    if (isEmpty(subscriptionList.results)) {
      return null
    }
    return subscriptionList.results[0]
  }
  return useQuery<Subscription | null, SynapseClientError>({
    ...options,
    enabled: isAuthenticated && (options?.enabled ?? true),
    queryKey: keyFactory.getSubscriptionQueryKey(objectId, objectType),
    queryFn,
  })
}

export function useGetSubscriberCount(
  topic: Topic,
  options?: Partial<UseQueryOptions<number, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getSubscriberCountQueryKey(
      topic.objectId,
      topic.objectType,
    ),
    queryFn: async () =>
      (
        await synapseClient.subscriptionServicesClient.postRepoV1SubscriptionSubscribersCount(
          { topic },
        )
      ).count ?? 0,
  })
}

export function useGetSubscribersInfinite<
  TData = InfiniteData<SubscriberPagedResultsGenerated>,
>(
  topic: Topic,
  options?: Partial<
    UseInfiniteQueryOptions<
      SubscriberPagedResultsGenerated,
      SynapseClientError,
      TData,
      QueryKey,
      string | undefined
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    SubscriberPagedResultsGenerated,
    SynapseClientError,
    TData,
    QueryKey,
    string | undefined
  >({
    ...options,
    queryKey: keyFactory.getSubscribersInfiniteQueryKey(
      topic.objectId,
      topic.objectType,
    ),
    queryFn: context =>
      synapseClient.subscriptionServicesClient.postRepoV1SubscriptionSubscribers(
        { topic, nextPageToken: context.pageParam },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

export function useGetAllSubscriptions<
  TData = InfiniteData<SubscriptionPagedResults>,
>(
  query: SubscriptionQuery,
  options?: Partial<
    UseInfiniteQueryOptions<
      SubscriptionPagedResults,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
  queryKeyOverride?: QueryKey,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()

  return useInfiniteQuery<
    SubscriptionPagedResults,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: queryKeyOverride ?? keyFactory.getAllSubscriptionsQueryKey(query),
    queryFn: async context => {
      const offset = context.pageParam
      const subscriptions = await SynapseClient.getAllSubscriptions(
        accessToken,
        10,
        offset,
        query,
      )
      subscriptions.results.forEach(subscription => {
        queryClient.setQueryData(
          keyFactory.getSubscriptionQueryKey(
            subscription.objectId,
            subscription.objectType,
          ),
          subscription,
        )
      })
      return subscriptions
    },
    initialPageParam: undefined,
    getNextPageParam: (page, allPages) => {
      const totalNumberOfFetchedResults = allPages.flatMap(
        page => page.results,
      ).length
      if (page.totalNumberOfResults > totalNumberOfFetchedResults) {
        return totalNumberOfFetchedResults
      }
      return undefined
    },
  })
}

export function usePostSubscription(
  options?: Partial<
    UseMutationOptions<Subscription, SynapseClientError, Topic>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<Subscription, SynapseClientError, Topic>({
    ...options,
    mutationFn: (topic: Topic) =>
      SynapseClient.postSubscription(accessToken, topic),
    onSuccess: async (newSubscription, variables, ctx, ...rest) => {
      queryClient.setQueryData<SubscriptionGenerated>(
        keyFactory.getSubscriptionByIdQueryKey(newSubscription.subscriptionId),
        newSubscription,
      )
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllSubscriptionsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getSubscriptionQueryKey(
            variables.objectId,
            variables.objectType,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getSubscribersQueryKey(
            variables.objectId,
            variables.objectType,
          ),
        }),
      ])

      if (options?.onSuccess) {
        await options.onSuccess(newSubscription, variables, ctx, ...rest)
      }
    },
  })
}

export function useDeleteSubscription(
  options?: Partial<UseMutationOptions<void, SynapseClientError, Subscription>>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, Subscription>({
    ...options,
    mutationFn: (subscription: Subscription) =>
      SynapseClient.deleteSubscription(
        accessToken,
        subscription.subscriptionId,
      ),
    onSuccess: async (updatedSubscription, variables, ctx, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllSubscriptionsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getSubscriptionQueryKey(
            variables.objectId,
            variables.objectType,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getSubscribersQueryKey(
            variables.objectId,
            variables.objectType,
          ),
        }),
      ])

      if (options?.onSuccess) {
        await options.onSuccess(updatedSubscription, variables, ctx, ...rest)
      }
    },
  })
}

export type UseSubscriptionOptions = {
  /** Called with the new subscription once the user follows the topic */
  onSubscribed?: (subscription: Subscription) => void
  /** Called with the deleted subscription once the user no longer follows the topic */
  onUnsubscribed?: (subscription: Subscription) => void
}

export const useSubscription = (
  objectId: string,
  objectType: SubscriptionObjectType,
  { onSubscribed, onUnsubscribed }: UseSubscriptionOptions = {},
) => {
  const {
    data: subscription,
    isLoading: isLoadingGet,
    error: getError,
  } = useGetSubscription(objectId, objectType)
  const {
    mutate: postSubscription,
    isPending: isPendingCreate,
    error: createError,
  } = usePostSubscription({ onSuccess: onSubscribed })
  const {
    mutate: deleteSubscription,
    isPending: isPendingDelete,
    error: deleteError,
  } = useDeleteSubscription({
    onSuccess: (_, deletedSubscription) =>
      onUnsubscribed?.(deletedSubscription),
  })

  const isLoading: boolean = isLoadingGet || isPendingCreate || isPendingDelete
  const toggleSubscribed = useCallback(() => {
    if (subscription) {
      deleteSubscription(subscription)
    } else {
      postSubscription({ objectId, objectType })
    }
  }, [deleteSubscription, objectId, objectType, postSubscription, subscription])

  return {
    isLoading,
    subscription,
    toggleSubscribed,
    isSubscribed: Boolean(subscription),
    error: getError ?? createError ?? deleteError,
  }
}
