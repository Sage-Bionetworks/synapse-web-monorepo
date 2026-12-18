import {
  getRootWikiPageKey,
  getWikiAttachmentsFromEntity,
  getWikiPage,
} from '@/synapse-client'
import {
  SynapseClientError,
  SynapseContextType,
  useSynapseContext,
} from '@/utils'
import type { WikiPage as SynapseClientWikiPage } from '@sage-bionetworks/synapse-client'
import {
  FileHandleResults,
  ObjectType,
  WikiPage,
  WikiPageKey,
} from '@sage-bionetworks/synapse-types'
import {
  QueryClient,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { KeyFactory } from '../KeyFactory'
import type { WikiOwnerType, WikiPageReference } from './WikiPageReference'
import { getWikiOwnerClient } from './useWikiNavigation'

function getRootWikiPageKeyQueryOptions(
  objectType: ObjectType,
  objectId: string,
  synapseContext: SynapseContextType,
): UseQueryOptions<WikiPageKey | null, SynapseClientError> {
  const { keyFactory, accessToken } = synapseContext
  return {
    queryKey: keyFactory.getRootWikiPageKeyQueryKey(objectType, objectId),
    queryFn: () => getRootWikiPageKey(accessToken, objectType, objectId),
  }
}

export const useGetRootWikiPageKey = (
  ownerObjectType: ObjectType,
  ownerObjectId: string,
  options?: Partial<UseQueryOptions<WikiPageKey | null, SynapseClientError>>,
) => {
  const synapseContext = useSynapseContext()

  return useQuery({
    ...options,
    ...getRootWikiPageKeyQueryOptions(
      ownerObjectType,
      ownerObjectId,
      synapseContext,
    ),
  })
}

export const useGetWikiPage = (
  wikiPageKey: WikiPageKey,
  options?: Partial<UseQueryOptions<WikiPage, SynapseClientError>>,
) => {
  const synapseContext = useSynapseContext()
  const { accessToken, keyFactory } = synapseContext
  const queryClient = useQueryClient()

  return useQuery({
    ...options,
    queryKey: keyFactory.getWikiPageQueryKey(wikiPageKey),
    queryFn: async () => {
      let wikiPageId = wikiPageKey.wikiPageId
      if (!wikiPageId) {
        const rootWikiPageKey = await queryClient.fetchQuery(
          getRootWikiPageKeyQueryOptions(
            wikiPageKey.ownerObjectType,
            wikiPageKey.ownerObjectId,
            synapseContext,
          ),
        )
        if (rootWikiPageKey) {
          wikiPageId = rootWikiPageKey.wikiPageId
        }
      }
      return getWikiPage(accessToken, {
        ...wikiPageKey,
        wikiPageId: wikiPageId,
      })
    },
  })
}

export function useGetWikiAttachments(
  wikiPageKey: WikiPageKey,
  options?: Partial<UseQueryOptions<FileHandleResults, SynapseClientError>>,
) {
  const synapseContext = useSynapseContext()
  const { accessToken, keyFactory } = synapseContext
  const queryClient = useQueryClient()

  return useQuery({
    ...options,
    queryKey: keyFactory.getWikiAttachmentsQueryKey(wikiPageKey),
    queryFn: async () => {
      let wikiPageId = wikiPageKey.wikiPageId
      if (!wikiPageId) {
        const rootWikiPageKey = await queryClient.fetchQuery(
          getRootWikiPageKeyQueryOptions(
            wikiPageKey.ownerObjectType,
            wikiPageKey.ownerObjectId,
            synapseContext,
          ),
        )
        if (rootWikiPageKey) {
          wikiPageId = rootWikiPageKey.wikiPageId
        }
      }
      return getWikiAttachmentsFromEntity(
        accessToken,
        wikiPageKey.ownerObjectId,
        wikiPageId,
        wikiPageKey.ownerObjectType,
      )
    },
  })
}

export type CreateWikiPageInput = {
  ownerObjectType: ObjectType
  ownerObjectId: string
  wikiPage: Omit<
    WikiPage,
    'id' | 'etag' | 'createdOn' | 'createdBy' | 'modifiedOn' | 'modifiedBy'
  >
}

/**
 * Caches a page the editor just saved, and marks stale what saving it changed: the page's
 * attachments and version history, and the owner's page titles when the page is new or renamed.
 */
async function onWikiPageSaved(
  queryClient: QueryClient,
  keyFactory: KeyFactory,
  ownerObjectType: ObjectType,
  ownerObjectId: string,
  wikiPage: SynapseClientWikiPage,
) {
  if (!wikiPage.id) {
    return
  }
  const wikiPageReference: WikiPageReference = {
    // Saving through the owner's wiki client succeeded, so the owner can have a wiki
    ownerObjectType: ownerObjectType as WikiOwnerType,
    ownerObjectId,
    wikiPageId: wikiPage.id,
  }
  const pageQueryKey = keyFactory.getWikiPageQueryKey(wikiPageReference)
  // A created page has no cached entry; the header tree holds only titles and parents
  const previousPage =
    queryClient.getQueryData<SynapseClientWikiPage>(pageQueryKey)
  const headerTreeChanged =
    !previousPage || previousPage.title !== wikiPage.title
  queryClient.setQueryData(pageQueryKey, wikiPage)
  await Promise.all([
    headerTreeChanged &&
      queryClient.invalidateQueries({
        queryKey: keyFactory.getWikiHeaderTreeQueryKey(
          wikiPageReference.ownerObjectType,
          ownerObjectId,
        ),
      }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getWikiAttachmentsQueryKey(wikiPageReference),
    }),
    queryClient.invalidateQueries({
      queryKey: keyFactory.getWikiHistoryQueryKey(wikiPageReference),
    }),
  ])
}

export const useCreateWikiPage = (
  options?: UseMutationOptions<
    SynapseClientWikiPage,
    SynapseClientError,
    CreateWikiPageInput
  >,
) => {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    SynapseClientWikiPage,
    SynapseClientError,
    CreateWikiPageInput
  >({
    ...options,
    mutationFn: input =>
      getWikiOwnerClient(synapseClient, input.ownerObjectType).createPage({
        ownerId: input.ownerObjectId,
        wikiPage: input.wikiPage,
      }),
    onSuccess: async (wikiPage, input, ...rest) => {
      await onWikiPageSaved(
        queryClient,
        keyFactory,
        input.ownerObjectType,
        input.ownerObjectId,
        wikiPage,
      )

      // A page created without a parent is the owner's new root page
      if (wikiPage.id && !wikiPage.parentWikiId) {
        const rootWikiPageKey: WikiPageKey = {
          wikiPageId: wikiPage.id,
          ownerObjectId: input.ownerObjectId,
          ownerObjectType: input.ownerObjectType,
        }
        queryClient.setQueryData(
          keyFactory.getRootWikiPageKeyQueryKey(
            input.ownerObjectType,
            input.ownerObjectId,
          ),
          rootWikiPageKey,
        )
      }

      await options?.onSuccess?.(wikiPage, input, ...rest)
    },
  })
}

export type UpdateWikiPageInput = {
  ownerObjectType: ObjectType
  ownerObjectId: string
  wikiPage: WikiPage
}

export const useUpdateWikiPage = (
  options?: UseMutationOptions<
    SynapseClientWikiPage,
    SynapseClientError,
    UpdateWikiPageInput
  >,
) => {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    SynapseClientWikiPage,
    SynapseClientError,
    UpdateWikiPageInput
  >({
    ...options,
    mutationFn: input =>
      getWikiOwnerClient(synapseClient, input.ownerObjectType).updatePage({
        ownerId: input.ownerObjectId,
        wikiId: input.wikiPage.id,
        wikiPage: input.wikiPage,
      }),
    onSuccess: async (wikiPage, input, ...rest) => {
      await onWikiPageSaved(
        queryClient,
        keyFactory,
        input.ownerObjectType,
        input.ownerObjectId,
        wikiPage,
      )
      await options?.onSuccess?.(wikiPage, input, ...rest)
    },
  })
}
