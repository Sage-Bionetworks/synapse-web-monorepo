import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils'
import {
  DiscussionFilter as DiscussionFilterGenerated,
  DiscussionSearchRequest,
  DiscussionSearchResponse,
  DiscussionThreadBundle as DiscussionThreadBundleGenerated,
  DiscussionThreadOrder as DiscussionThreadOrderGenerated,
} from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  DiscussionFilter,
  DiscussionThreadBundle,
  DiscussionThreadOrder,
  Forum,
  PaginatedResults,
} from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useQuery,
  UseQueryOptions,
} from '@tanstack/react-query'
import { getNextPageParamForPaginatedResults } from '../InfiniteQueryUtils'

export function useGetModerators(
  forumId: string,
  options?: Partial<UseQueryOptions<string[], SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getForumModeratorsQueryKey(forumId),
    queryFn: () => SynapseClient.getAllModerators(accessToken, forumId),
  })
}

export function useGetForumMetadata(
  forumId: string,
  options?: Partial<UseQueryOptions<Forum, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getForumMetadataQueryKey(forumId),
    queryFn: () => SynapseClient.getForumMetadata(accessToken, forumId),
  })
}

export function useGetForumThreadsInfinite<
  TData = InfiniteData<PaginatedResults<DiscussionThreadBundle>>,
>(
  forumId: string,
  limit: number,
  sort: DiscussionThreadOrder,
  ascending: boolean,
  filter?: DiscussionFilter,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResults<DiscussionThreadBundle>,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResults<DiscussionThreadBundle>,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: keyFactory.getForumThreadsQueryKey(
      forumId,
      limit,
      sort,
      ascending,
      filter,
    ),
    queryFn: async context => {
      return SynapseClient.getForumThreads(
        accessToken,
        forumId,
        context.pageParam,
        limit,
        sort,
        ascending,
        filter,
      )
    },
    initialPageParam: undefined,
    getNextPageParam: getNextPageParamForPaginatedResults,
  })
}

export function useSearchForumInfinite<
  TData = InfiniteData<DiscussionSearchResponse>,
>(
  forumId: string,
  discussionSearchRequest: Omit<DiscussionSearchRequest, 'nextPageToken'>,
  options?: Partial<
    UseInfiniteQueryOptions<
      DiscussionSearchResponse,
      SynapseClientError,
      TData,
      QueryKey,
      DiscussionSearchRequest['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    DiscussionSearchResponse,
    SynapseClientError,
    TData,
    QueryKey,
    DiscussionSearchRequest['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getForumSearchQueryKey(
      forumId,
      discussionSearchRequest,
    ),
    queryFn: context =>
      synapseClient.discussionServicesClient.postRepoV1ForumForumIdSearch({
        forumId,
        discussionSearchRequest: {
          ...discussionSearchRequest,
          nextPageToken: context.pageParam,
        },
      }),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/**
 * Get the discussion threads that reference an entity, across all projects.
 */
export function useGetEntityThreadsInfinite<
  TData = InfiniteData<PaginatedResults<DiscussionThreadBundleGenerated>>,
>(
  entityId: string,
  limit: number,
  sort: DiscussionThreadOrderGenerated,
  ascending: boolean,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResults<DiscussionThreadBundleGenerated>,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResults<DiscussionThreadBundleGenerated>,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: keyFactory.getEntityThreadsQueryKey(
      entityId,
      limit,
      sort,
      ascending,
    ),
    queryFn: async context => {
      const response =
        await synapseClient.discussionServicesClient.getRepoV1EntityIdThreads({
          id: entityId,
          offset: context.pageParam ?? 0,
          limit,
          sort,
          ascending,
        })
      return { ...response, results: response.results ?? [] }
    },
    initialPageParam: undefined,
    getNextPageParam: getNextPageParamForPaginatedResults,
  })
}

/** How often the forum's thread count is checked for threads added or removed by others */
export const THREAD_COUNT_POLL_INTERVAL_MS = 80_000

/**
 * The number of threads in a forum that match `filter`, checked again every THREAD_COUNT_POLL_INTERVAL_MS
 * unless `options` say otherwise
 */
export function useGetForumThreadCount(
  forumId: string,
  filter: DiscussionFilterGenerated,
  options?: Partial<UseQueryOptions<number, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    refetchInterval: THREAD_COUNT_POLL_INTERVAL_MS,
    ...options,
    queryKey: keyFactory.getForumThreadCountQueryKey(forumId, filter),
    queryFn: async () =>
      (
        await synapseClient.discussionServicesClient.getRepoV1ForumForumIdThreadcount(
          { forumId, filter },
        )
      ).count ?? 0,
  })
}
