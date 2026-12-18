import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  buildWikiTree,
  findWikiTreeNode,
  getWikiTreeIdList,
  WikiTreeNode,
} from '@/components/Wiki/WikiPageTree/wikiTree'
import { useGetWikiHeaderTree } from '@/synapse-queries/wiki/useWikiNavigation'
import { useDeleteWikiPage } from '@/synapse-queries/wiki/useWikiMutations'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { Box, Typography } from '@mui/material'
import { V2WikiHeader } from '@sage-bionetworks/synapse-client'
import { useMemo } from 'react'
import styles from './DeleteWikiPageDialog.module.scss'

export const CONFIRM_DELETE_PAGE_TITLE = 'Confirm Deletion'
export const CONFIRM_DELETE_PAGES_TITLE = 'Confirm Delete'
export const DELETE_WIKI_PAGE_CONFIRMATION_MESSAGE =
  'Are you sure you want to delete this wiki page?'
export const ROOT_WIKI_PAGE_NAME = '(the root wiki)'
export const WIKI_DELETED_MESSAGE = 'The Wiki was successfully deleted.'

export type DeleteWikiPageDialogProps = {
  wikiPage: WikiPageReference
  onCancel: () => void
  /** Called once the page is deleted, with its parent page; the root page has none */
  onDeleted: (parentWikiId?: string) => void
}

type PlannedDeletion = {
  /** The page and the pages beneath it, which the repository deletes with it; absent when the wiki has one page */
  subtree?: WikiTreeNode
  /** The pages beneath the page */
  descendantWikiPageIds: string[]
  parentWikiId?: string
}

function planDeletion(
  headers: V2WikiHeader[],
  wikiPageId: string,
): PlannedDeletion {
  if (headers.length <= 1) {
    return { descendantWikiPageIds: [] }
  }
  const root = buildWikiTree(headers)
  const subtree = root && findWikiTreeNode(root, wikiPageId)
  const [, ...descendantWikiPageIds] = subtree ? getWikiTreeIdList(subtree) : []
  const parentWikiId = headers.find(h => h.id === wikiPageId)?.parentId
  return { subtree, descendantWikiPageIds, parentWikiId }
}

function WikiPageListItem(props: { node: WikiTreeNode; isRoot: boolean }) {
  const { node, isRoot } = props
  return (
    <li>
      {isRoot ? ROOT_WIKI_PAGE_NAME : node.title}
      {node.children.length > 0 && (
        <ul>
          {node.children.map(child => (
            <WikiPageListItem key={child.id} node={child} isRoot={false} />
          ))}
        </ul>
      )}
    </li>
  )
}

function SubtreeConfirmation(props: {
  subtree: WikiTreeNode
  isRoot: boolean
}) {
  const { subtree, isRoot } = props
  return (
    <Box>
      <Typography variant="body1">
        Are you sure you want to delete the wiki page &quot;
        {isRoot ? ROOT_WIKI_PAGE_NAME : subtree.title}&quot; and all subpages?
      </Typography>
      <Typography variant="body1">
        The following wiki page(s) will be deleted:
      </Typography>
      <ul className={styles.pages}>
        <WikiPageListItem node={subtree} isRoot={isRoot} />
      </ul>
      <Typography variant="body1">
        There is <strong className={styles.noUndo}>NO UNDO</strong> for deleting
        wiki pages; once deleted these pages cannot be recovered.
      </Typography>
    </Box>
  )
}

/**
 * Asks the user to confirm deleting a wiki page, as SynapseWebClient did: a plain confirmation when the wiki has only
 * this page, otherwise the page and every page beneath it, which the repository deletes with it. Deletes the page once
 * the user confirms.
 */
export default function DeleteWikiPageDialog(props: DeleteWikiPageDialogProps) {
  const { wikiPage, onCancel, onDeleted } = props
  // The list must show every page that will be deleted, so the tree is read again rather than taken from the cache
  const {
    data: headers,
    error: headerTreeError,
    isFetchedAfterMount,
  } = useGetWikiHeaderTree(wikiPage.ownerObjectType, wikiPage.ownerObjectId, {
    refetchOnMount: 'always',
  })
  const plannedDeletion = useMemo(
    () =>
      headers && isFetchedAfterMount
        ? planDeletion(headers, wikiPage.wikiPageId)
        : undefined,
    [headers, isFetchedAfterMount, wikiPage.wikiPageId],
  )
  const {
    mutate: deleteWikiPage,
    isPending,
    error: deleteError,
  } = useDeleteWikiPage({
    // Here rather than in mutate, so the caller leaves the page before its queries are removed
    onSuccess: () => {
      displayToast(WIKI_DELETED_MESSAGE, 'info')
      onDeleted(plannedDeletion?.parentWikiId)
    },
  })

  const subtree = plannedDeletion?.subtree
  let content = <SynapseSpinner />
  if (headerTreeError) {
    content = <ErrorBanner error={headerTreeError} />
  } else if (subtree) {
    content = (
      <SubtreeConfirmation
        subtree={subtree}
        isRoot={!plannedDeletion.parentWikiId}
      />
    )
  } else if (plannedDeletion) {
    content = (
      <Typography variant="body1">
        {DELETE_WIKI_PAGE_CONFIRMATION_MESSAGE}
      </Typography>
    )
  }

  return (
    <ConfirmationDialog
      open
      title={subtree ? CONFIRM_DELETE_PAGES_TITLE : CONFIRM_DELETE_PAGE_TITLE}
      maxWidth={subtree ? 'md' : 'sm'}
      fullWidth
      content={
        <>
          {content}
          {deleteError && <ErrorBanner error={deleteError} />}
        </>
      }
      onCancel={onCancel}
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{
        children: 'Delete',
        color: 'error',
        disabled: !plannedDeletion || isPending,
      }}
      onConfirm={() =>
        deleteWikiPage({
          ...wikiPage,
          descendantWikiPageIds: plannedDeletion?.descendantWikiPageIds,
        })
      }
    />
  )
}
