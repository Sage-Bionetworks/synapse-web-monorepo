import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  SynapseClientError,
  V2WikiHeader,
  V2WikiOrderHint,
  V2WikiPage,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import type { WikiPageReference } from './WikiPageReference'
import { getWikiOwnerClient } from './useWikiNavigation'

export type RestoreWikiPageVersionInput = {
  wikiPage: WikiPageReference
  wikiVersion: number
}

export type UpdateWikiOrderHintInput = {
  entityId: string
  /** Every page ID, in the order the editor gave them */
  idList: string[]
}

export type MoveWikiPageInput = {
  wikiPage: WikiPageReference
  parentWikiId: string
}

export type DeleteWikiPageInput = WikiPageReference & {
  /** The pages beneath it, which the repository deletes along with it */
  descendantWikiPageIds?: string[]
}

/**
 * Deletes a wiki page. The repository also deletes the pages beneath it.
 */
export function useDeleteWikiPage(
  options?: UseMutationOptions<void, SynapseClientError, DeleteWikiPageInput>,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, DeleteWikiPageInput>({
    ...options,
    mutationFn: wikiPage =>
      getWikiOwnerClient(synapseClient, wikiPage.ownerObjectType).deletePage({
        ownerId: wikiPage.ownerObjectId,
        wikiId: wikiPage.wikiPageId,
      }),
    onSuccess: async (data, input, ...rest) => {
      const { descendantWikiPageIds = [], ...wikiPage } = input
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getWikiHeaderTreeQueryKey(
            wikiPage.ownerObjectType,
            wikiPage.ownerObjectId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getRootWikiPageKeyQueryKey(
            wikiPage.ownerObjectType,
            wikiPage.ownerObjectId,
          ),
        }),
      ])
      // The caller moves off the deleted page first, so no mounted query refetches a page that is gone
      await options?.onSuccess?.(data, input, ...rest)
      for (const wikiPageId of [
        wikiPage.wikiPageId,
        ...descendantWikiPageIds,
      ]) {
        // The page's key prefixes its attachments, history and versions
        queryClient.removeQueries({
          queryKey: keyFactory.getWikiPageQueryKey({ ...wikiPage, wikiPageId }),
        })
      }
    },
  })
}

/**
 * Makes an earlier version of a wiki page its current version, as a new version.
 */
export function useRestoreWikiPageVersion(
  options?: UseMutationOptions<
    V2WikiPage,
    SynapseClientError,
    RestoreWikiPageVersionInput
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    V2WikiPage,
    SynapseClientError,
    RestoreWikiPageVersionInput
  >({
    ...options,
    mutationFn: ({ wikiPage, wikiVersion }) =>
      getWikiOwnerClient(
        synapseClient,
        wikiPage.ownerObjectType,
      ).restoreVersion({
        ownerId: wikiPage.ownerObjectId,
        wikiId: wikiPage.wikiPageId,
        wikiVersion,
      }),
    onSuccess: async (data, input, ...rest) => {
      const { wikiPage } = input
      // Saved versions never change, so the page's cached versions stay
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getWikiPageQueryKey(wikiPage),
          exact: true,
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getWikiAttachmentsQueryKey(wikiPage),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getWikiHistoryQueryKey(wikiPage),
        }),
        // The restored version may have had another title
        queryClient.invalidateQueries({
          queryKey: keyFactory.getWikiHeaderTreeQueryKey(
            wikiPage.ownerObjectType,
            wikiPage.ownerObjectId,
          ),
        }),
      ])
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}

/**
 * Saves the order of a project's or folder's wiki pages.
 */
export function useUpdateWikiOrderHint(
  options?: UseMutationOptions<
    V2WikiOrderHint,
    SynapseClientError,
    UpdateWikiOrderHintInput
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    V2WikiOrderHint,
    SynapseClientError,
    UpdateWikiOrderHintInput
  >({
    ...options,
    mutationFn: async ({ entityId, idList }) => {
      const client = synapseClient.wikiPageServices2Client
      // Read the hint from the repository, not the cache, so the PUT carries its current etag
      const orderHint = await client.getRepoV1EntityOwnerIdWiki2orderhint({
        ownerId: entityId,
      })
      return client.putRepoV1EntityOwnerIdWiki2orderhint({
        ownerId: entityId,
        v2WikiOrderHint: { ...orderHint, idList },
      })
    },
    onSuccess: async (data, input, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getWikiOrderHintQueryKey(input.entityId),
        data,
      )
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}

/**
 * Gives a wiki page another parent page.
 */
export function useMoveWikiPage(
  options?: UseMutationOptions<
    V2WikiPage,
    SynapseClientError,
    MoveWikiPageInput
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<V2WikiPage, SynapseClientError, MoveWikiPageInput>({
    ...options,
    mutationFn: async ({ wikiPage, parentWikiId }) => {
      const client = getWikiOwnerClient(synapseClient, wikiPage.ownerObjectType)
      const request = {
        ownerId: wikiPage.ownerObjectId,
        wikiId: wikiPage.wikiPageId,
      }
      // The V2 page refers to its markdown by file handle, so the PUT keeps the content as it is
      const v2WikiPage = await client.getV2Page(request)
      return client.updateV2Page({
        ...request,
        v2WikiPage: { ...v2WikiPage, parentWikiId },
      })
    },
    onSuccess: async (data, input, ...rest) => {
      const { wikiPage, parentWikiId } = input
      const headerTreeQueryKey = keyFactory.getWikiHeaderTreeQueryKey(
        wikiPage.ownerObjectType,
        wikiPage.ownerObjectId,
      )
      // The cached tree shows the move at once, so the caller need not wait for the tree to be read again
      queryClient.setQueryData<V2WikiHeader[]>(headerTreeQueryKey, headers =>
        headers?.map(header =>
          header.id === wikiPage.wikiPageId
            ? { ...header, parentId: parentWikiId }
            : header,
        ),
      )
      void queryClient.invalidateQueries({ queryKey: headerTreeQueryKey })
      // Moving the page changed its parent and etag
      void queryClient.invalidateQueries({
        queryKey: keyFactory.getWikiPageQueryKey(wikiPage),
      })
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}
