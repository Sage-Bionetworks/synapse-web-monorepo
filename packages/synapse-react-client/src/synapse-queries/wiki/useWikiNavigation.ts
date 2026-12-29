import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  PaginatedResultsOfV2WikiHeader,
  PaginatedResultsOfV2WikiHistorySnapshot,
  SynapseClient,
  SynapseClientError,
  V2WikiHeader,
  V2WikiOrderHint,
  V2WikiPage,
  WikiPage,
} from '@sage-bionetworks/synapse-client'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useQuery,
  UseQueryOptions,
} from '@tanstack/react-query'
import type { WikiOwnerType, WikiPageReference } from './WikiPageReference'

/** The repository pages the header tree in chunks of at most this many headers. */
export const WIKI_HEADER_TREE_PAGE_SIZE = 50

/** History snapshots per page, as SynapseWebClient loaded them. */
export const WIKI_HISTORY_PAGE_SIZE = 10

type OwnerPageRequest = { ownerId: string; offset: number; limit: number }
type WikiPageRequest = OwnerPageRequest & { wikiId: string }
type WikiRequest = { ownerId: string; wikiId: string }
type WikiVersionRequest = WikiRequest & { wikiVersion: number }

/** The generated client's wiki operations for each owner type, which differ only in their path. */
export type WikiOwnerClient = {
  getHeaderTree: (
    request: OwnerPageRequest,
  ) => Promise<PaginatedResultsOfV2WikiHeader>
  getHistory: (
    request: WikiPageRequest,
  ) => Promise<PaginatedResultsOfV2WikiHistorySnapshot>
  getVersion: (request: WikiVersionRequest) => Promise<WikiPage>
  createPage: (request: {
    ownerId: string
    wikiPage: WikiPage
  }) => Promise<WikiPage>
  updatePage: (
    request: WikiRequest & { wikiPage: WikiPage },
  ) => Promise<WikiPage>
  deletePage: (request: WikiRequest) => Promise<void>
  restoreVersion: (request: WikiVersionRequest) => Promise<V2WikiPage>
  getV2Page: (request: WikiRequest) => Promise<V2WikiPage>
  updateV2Page: (
    request: WikiRequest & { v2WikiPage: V2WikiPage },
  ) => Promise<V2WikiPage>
}

/**
 * The wiki operations for an owner type.
 * @throws Error when objects of `ownerObjectType` cannot have a wiki
 */
export function getWikiOwnerClient(
  { wikiPageServicesClient: v1, wikiPageServices2Client: v2 }: SynapseClient,
  ownerObjectType: ObjectType,
): WikiOwnerClient {
  switch (ownerObjectType) {
    case ObjectType.ENTITY:
      return {
        getHeaderTree: r => v2.getRepoV1EntityOwnerIdWikiheadertree2(r),
        getHistory: r => v2.getRepoV1EntityOwnerIdWiki2WikiIdWikihistory(r),
        getVersion: r => v1.getRepoV1EntityOwnerIdWikiWikiId(r),
        createPage: r => v1.postRepoV1EntityOwnerIdWiki(r),
        updatePage: r => v1.putRepoV1EntityOwnerIdWikiWikiId(r),
        deletePage: r => v2.deleteRepoV1EntityOwnerIdWiki2WikiId(r),
        restoreVersion: r => v2.putRepoV1EntityOwnerIdWiki2WikiIdWikiVersion(r),
        getV2Page: r => v2.getRepoV1EntityOwnerIdWiki2WikiId(r),
        updateV2Page: r => v2.putRepoV1EntityOwnerIdWiki2WikiId(r),
      }
    case ObjectType.EVALUATION:
      return {
        getHeaderTree: r => v2.getRepoV1EvaluationOwnerIdWikiheadertree2(r),
        getHistory: r => v2.getRepoV1EvaluationOwnerIdWiki2WikiIdWikihistory(r),
        getVersion: r => v1.getRepoV1EvaluationOwnerIdWikiWikiId(r),
        createPage: r => v1.postRepoV1EvaluationOwnerIdWiki(r),
        updatePage: r => v1.putRepoV1EvaluationOwnerIdWikiWikiId(r),
        deletePage: r => v2.deleteRepoV1EvaluationOwnerIdWiki2WikiId(r),
        restoreVersion: r =>
          v2.putRepoV1EvaluationOwnerIdWiki2WikiIdWikiVersion(r),
        getV2Page: r => v2.getRepoV1EvaluationOwnerIdWiki2WikiId(r),
        updateV2Page: r => v2.putRepoV1EvaluationOwnerIdWiki2WikiId(r),
      }
    case ObjectType.ACCESS_REQUIREMENT:
      return {
        getHeaderTree: r =>
          v2.getRepoV1AccessRequirementOwnerIdWikiheadertree2(r),
        getHistory: r =>
          v2.getRepoV1AccessRequirementOwnerIdWiki2WikiIdWikihistory(r),
        getVersion: r => v1.getRepoV1AccessRequirementOwnerIdWikiWikiId(r),
        createPage: r => v1.postRepoV1AccessRequirementOwnerIdWiki(r),
        updatePage: r => v1.putRepoV1AccessRequirementOwnerIdWikiWikiId(r),
        deletePage: r => v2.deleteRepoV1AccessRequirementOwnerIdWiki2WikiId(r),
        restoreVersion: r =>
          v2.putRepoV1AccessRequirementOwnerIdWiki2WikiIdWikiVersion(r),
        getV2Page: r => v2.getRepoV1AccessRequirementOwnerIdWiki2WikiId(r),
        updateV2Page: r => v2.putRepoV1AccessRequirementOwnerIdWiki2WikiId(r),
      }
    default:
      throw new Error(`A ${ownerObjectType} cannot have a wiki`)
  }
}

/**
 * Every page of an owner's wiki, as headers in the order the repository returns them.
 */
export function useGetWikiHeaderTree(
  ownerObjectType: WikiOwnerType,
  ownerObjectId: string,
  options?: Partial<UseQueryOptions<V2WikiHeader[], SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getWikiHeaderTreeQueryKey(
      ownerObjectType,
      ownerObjectId,
    ),
    queryFn: async () => {
      const client = getWikiOwnerClient(synapseClient, ownerObjectType)
      const headers: V2WikiHeader[] = []
      // The tree has no total count, so pages are read one after another until one comes back short
      for (;;) {
        const page = await client.getHeaderTree({
          ownerId: ownerObjectId,
          offset: headers.length,
          limit: WIKI_HEADER_TREE_PAGE_SIZE,
        })
        const results = page.results ?? []
        headers.push(...results)
        if (results.length < WIKI_HEADER_TREE_PAGE_SIZE) {
          return headers
        }
      }
    },
  })
}

/**
 * The order an editor gave a project's or folder's wiki pages. Only entity wikis have one.
 */
export function useGetWikiOrderHint(
  entityId: string,
  options?: Partial<UseQueryOptions<V2WikiOrderHint, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getWikiOrderHintQueryKey(entityId),
    queryFn: () =>
      synapseClient.wikiPageServices2Client.getRepoV1EntityOwnerIdWiki2orderhint(
        { ownerId: entityId },
      ),
  })
}

/**
 * A wiki page's versions, newest first, a page of `WIKI_HISTORY_PAGE_SIZE` at a time.
 */
export function useGetWikiHistoryInfinite<
  TData = InfiniteData<PaginatedResultsOfV2WikiHistorySnapshot>,
>(
  wikiPage: WikiPageReference,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResultsOfV2WikiHistorySnapshot,
      SynapseClientError,
      TData,
      QueryKey,
      number
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResultsOfV2WikiHistorySnapshot,
    SynapseClientError,
    TData,
    QueryKey,
    number
  >({
    ...options,
    queryKey: keyFactory.getWikiHistoryQueryKey(wikiPage),
    queryFn: ({ pageParam }) =>
      getWikiOwnerClient(synapseClient, wikiPage.ownerObjectType).getHistory({
        ownerId: wikiPage.ownerObjectId,
        wikiId: wikiPage.wikiPageId,
        offset: pageParam,
        limit: WIKI_HISTORY_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      (lastPage.results?.length ?? 0) < WIKI_HISTORY_PAGE_SIZE
        ? undefined
        : allPages.length * WIKI_HISTORY_PAGE_SIZE,
  })
}

/**
 * A wiki page as it was at one version of its history.
 */
export function useGetWikiPageVersion(
  wikiPage: WikiPageReference,
  wikiVersion: number,
  options?: Partial<UseQueryOptions<WikiPage, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getWikiPageVersionQueryKey(wikiPage, wikiVersion),
    queryFn: () =>
      getWikiOwnerClient(synapseClient, wikiPage.ownerObjectType).getVersion({
        ownerId: wikiPage.ownerObjectId,
        wikiId: wikiPage.wikiPageId,
        wikiVersion,
      }),
  })
}
