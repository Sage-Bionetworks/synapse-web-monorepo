import SynapseClient from '@/synapse-client'
import {
  SynapseClientError,
  TypeFilter,
  UserGroupHeaderResponsePage,
} from '@sage-bionetworks/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { TYPE_FILTER, UserGroupHeader } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { chunk } from 'lodash-es'
import { SynapseQueriesContext } from '../types'

export function getUserGroupHeaderQuery(
  principalId: string,
  context: SynapseQueriesContext,
) {
  const { accessToken, keyFactory } = context
  return {
    queryKey: keyFactory.getUserGroupHeaderQueryKey(principalId),
    queryFn: async () => {
      const responsePage = await SynapseClient.getGroupHeadersBatch(
        [principalId],
        accessToken,
      )
      if (responsePage.children.length !== 1) {
        throw new Error(
          `Expected one response in getUserGroupHeaderQuery for id: ${principalId}, got ${responsePage.children.length}`,
        )
      }
      return responsePage.children[0]
    },
  }
}

/**
 * Get a single UserGroupHeader, utilizing a react-query cache.  This is always an unauthenticated call
 * (the user's current email address will never be returned in the result).
 * @param principalId
 * @param options
 * @returns
 */
export function useGetUserGroupHeader(
  principalId: string,
  options?: Partial<UseQueryOptions<UserGroupHeader, SynapseClientError>>,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()

  return useQuery({
    ...options,
    ...getUserGroupHeaderQuery(principalId, { ...synapseContext, queryClient }),
  })
}

/** The most principal IDs sent in one `userGroupHeaders/batch` request, which takes its IDs in the URL */
export const USER_GROUP_HEADERS_BATCH_SIZE = 45

/** The UserGroupHeaders of the principals; also caches each header under its single-principal key */
export function getUserGroupHeadersQuery(
  principalIds: string[],
  context: SynapseQueriesContext,
) {
  const { accessToken, keyFactory, queryClient } = context
  return {
    queryKey: keyFactory.getUserGroupHeaderBatchQueryKey(principalIds),
    queryFn: async () => {
      const responses = await Promise.all(
        chunk(principalIds, USER_GROUP_HEADERS_BATCH_SIZE).map(ids =>
          SynapseClient.getGroupHeadersBatch(ids, accessToken),
        ),
      )
      const userGroupHeaders = responses.flatMap(response => response.children)
      userGroupHeaders.forEach(userGroupHeader => {
        queryClient.setQueryData(
          keyFactory.getUserGroupHeaderQueryKey(userGroupHeader.ownerId),
          userGroupHeader,
        )
      })
      return userGroupHeaders
    },
  }
}

/**
 * Get an array of UserGroupHeaders, utilizing a react-query cache.  This is always an unauthenticated call
 * (the users current email addresses will never be returned in the result).
 * @param principalIds
 * @param options
 * @returns
 */
export function useGetUserGroupHeaders(
  principalIds: string[],
  options?: Partial<UseQueryOptions<UserGroupHeader[], SynapseClientError>>,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()

  return useQuery<UserGroupHeader[], SynapseClientError>({
    ...options,
    ...getUserGroupHeadersQuery(principalIds, {
      ...synapseContext,
      queryClient,
    }),
  })
}

export function useSearchUserGroupHeaders(
  prefix: string,
  filter?: TYPE_FILTER,
  options?: Partial<UseQueryOptions<UserGroupHeader[], SynapseClientError>>,
) {
  const { keyFactory, accessToken } = useSynapseContext()
  const queryKey = keyFactory.getUserGroupHeaderSearchQueryKey(prefix, filter)

  return useQuery({
    ...options,
    queryKey: queryKey,
    queryFn: async () => {
      const responsePage = await SynapseClient.getUserGroupHeaders(
        prefix,
        filter,
        undefined,
        undefined,
        accessToken,
      )
      return responsePage.children
    },
  })
}

export function useGetUserGroupHeaderWithAlias(
  aliases: string[],
  options?: Partial<UseQueryOptions<UserGroupHeader[], SynapseClientError>>,
) {
  const { keyFactory, accessToken } = useSynapseContext()

  const queryKey = keyFactory.getUserGroupHeaderWithAliasQueryKey(aliases)

  return useQuery({
    ...options,
    queryKey: queryKey,
    queryFn: async () => {
      const response = await SynapseClient.postUserGroupHeadersWithAlias(
        aliases,
        accessToken,
      )
      return response.list
    },
  })
}

/** The most headers requested in one page of {@link useSearchUserGroupHeadersInfinite} */
export const USER_GROUP_HEADER_SEARCH_PAGE_SIZE = 24

/**
 * Searches users and/or teams by name prefix a page at a time, from the result offset `start`. Only an empty page is
 * the last: the backend drops headers it cannot show (another realm, or no name alias) from a page after selecting
 * it, so a short page can come before more results. An empty prefix sends no prefix.
 */
export function useSearchUserGroupHeadersInfinite(
  prefix: string,
  typeFilter: TypeFilter,
  start: number = 0,
  options?: Partial<
    UseInfiniteQueryOptions<
      UserGroupHeaderResponsePage,
      SynapseClientError,
      InfiniteData<UserGroupHeaderResponsePage>,
      QueryKey,
      number
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery<
    UserGroupHeaderResponsePage,
    SynapseClientError,
    InfiniteData<UserGroupHeaderResponsePage>,
    QueryKey,
    number
  >({
    ...options,
    queryKey: keyFactory.getUserGroupHeaderSearchInfiniteQueryKey(
      prefix,
      typeFilter,
      start,
    ),
    initialPageParam: start,
    queryFn: ({ pageParam }) =>
      synapseClient.userProfileServicesClient.getRepoV1UserGroupHeaders({
        prefix: prefix || undefined,
        typeFilter,
        limit: USER_GROUP_HEADER_SEARCH_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.children?.length
        ? lastPageParam + USER_GROUP_HEADER_SEARCH_PAGE_SIZE
        : undefined,
  })
}
