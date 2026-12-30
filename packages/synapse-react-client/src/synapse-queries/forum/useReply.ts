import SynapseClient from '@/synapse-client'
import { SynapseClientError, useSynapseContext } from '@/utils'
import { DiscussionFilter as DiscussionFilterGenerated } from '@sage-bionetworks/synapse-client'
import {
  CreateDiscussionReply,
  DiscussionFilter,
  DiscussionReplyBundle,
  DiscussionReplyOrder,
  Match,
  PaginatedResults,
  SubscriptionObjectType,
  UpdateDiscussionReply,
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
import { getNextPageParamForPaginatedResults } from '../InfiniteQueryUtils'

export function useGetRepliesInfinite<
  TData = InfiniteData<PaginatedResults<DiscussionReplyBundle>>,
>(
  threadId: string,
  ascending: boolean,
  limit: number,
  sort?: DiscussionReplyOrder,
  filter?: DiscussionFilter,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResults<DiscussionReplyBundle>,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResults<DiscussionReplyBundle>,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: keyFactory.getRepliesQueryKey(
      threadId,
      ascending,
      limit,
      sort,
      filter,
    ),
    queryFn: async context => {
      return SynapseClient.getReplies(
        accessToken,
        threadId,
        limit,
        context.pageParam,
        sort,
        ascending,
        filter,
      )
    },
    initialPageParam: undefined,
    getNextPageParam: getNextPageParamForPaginatedResults,
  })
}

export function useGetReply(
  reply: DiscussionReplyBundle,
  options?: Partial<UseQueryOptions<string, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryFn = async () => {
    const messageUrl = await SynapseClient.getReplyMessageUrl(
      reply.messageKey,
      accessToken,
    )
    const data = await fetch(messageUrl.messageUrl, {
      method: 'GET',
      headers: {
        Accept: '*/*',
        'Access-Control-Request-Headers': 'authorization',
        'Content-Type': 'text/plain; charset=utf-8',
      },
    })
    return data.text()
  }
  return useQuery<string, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getReplyQueryKey(
      reply.threadId,
      reply.id,
      reply.messageKey,
    ),
    queryFn,
  })
}

export function usePostReply(
  options?: UseMutationOptions<
    DiscussionReplyBundle,
    SynapseClientError,
    CreateDiscussionReply
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()
  return useMutation<
    DiscussionReplyBundle,
    SynapseClientError,
    CreateDiscussionReply
  >({
    ...options,
    mutationFn: (request: CreateDiscussionReply) =>
      SynapseClient.postReply(request, accessToken),
    onSuccess: async (newReply, variables, ctx, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllRepliesQueryKey(newReply.threadId),
        }),
        // Posting a reply will add the subscription, so invalidate query for list of subscribers
        queryClient.invalidateQueries({
          queryKey: keyFactory.getSubscribersQueryKey(
            newReply.threadId,
            SubscriptionObjectType.THREAD,
          ),
        }),
      ])
      if (options?.onSuccess) {
        await options.onSuccess(newReply, variables, ctx, ...rest)
      }
    },
  })
}

export function usePutReply(
  options?: UseMutationOptions<
    DiscussionReplyBundle,
    SynapseClientError,
    UpdateDiscussionReply
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<
    DiscussionReplyBundle,
    SynapseClientError,
    UpdateDiscussionReply
  >({
    ...options,
    mutationFn: (request: UpdateDiscussionReply) =>
      SynapseClient.putReply(request, accessToken),
    onSuccess: async (newReply, variables, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAllRepliesQueryKey(newReply.threadId),
      })

      if (options?.onSuccess) {
        await options.onSuccess(newReply, variables, ctx, ...rest)
      }
    },
  })
}

export function useDeleteReply(
  options?: Partial<UseMutationOptions<void, SynapseClientError, Match>>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, Match>({
    ...options,
    mutationFn: (match: Match) =>
      SynapseClient.deleteReply(accessToken, match.replyId),
    onSuccess: async (updatedReply, variables, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAllRepliesQueryKey(variables.threadId),
      })

      if (options?.onSuccess) {
        await options.onSuccess(updatedReply, variables, ctx, ...rest)
      }
    },
  })
}

/** How often a thread's reply count is checked for replies added or removed by others */
export const REPLY_COUNT_POLL_INTERVAL_MS = 70_000

/**
 * The number of replies in a thread that match `filter`, checked again every REPLY_COUNT_POLL_INTERVAL_MS
 * unless `options` say otherwise
 */
export function useGetThreadReplyCount(
  threadId: string,
  filter: DiscussionFilterGenerated,
  options?: Partial<UseQueryOptions<number, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    refetchInterval: REPLY_COUNT_POLL_INTERVAL_MS,
    ...options,
    queryKey: keyFactory.getThreadReplyCountQueryKey(threadId, filter),
    queryFn: async () =>
      (
        await synapseClient.discussionServicesClient.getRepoV1ThreadThreadIdReplycount(
          { threadId, filter },
        )
      ).count ?? 0,
  })
}

export function useGetReplyBundle(
  threadId: string,
  replyId: string,
  options?: Partial<UseQueryOptions<DiscussionReplyBundle, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getReplyBundleQueryKey(threadId, replyId),
    queryFn: async () =>
      (await synapseClient.discussionServicesClient.getRepoV1ReplyReplyId({
        replyId,
      })) as DiscussionReplyBundle,
  })
}
