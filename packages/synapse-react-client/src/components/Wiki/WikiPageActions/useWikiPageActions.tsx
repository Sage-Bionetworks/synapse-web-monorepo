import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  CreateWikiPageInput,
  useCreateWikiPage,
  useGetRootWikiPageKey,
} from '@/synapse-queries/wiki/useWiki'
import { useGetWikiHeaderTree } from '@/synapse-queries/wiki/useWikiNavigation'
import type {
  WikiPageOrRootReference,
  WikiPageReference,
} from '@/synapse-queries/wiki/WikiPageReference'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import {
  EntityType,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import AddWikiSubpageDialog, {
  ERROR_PAGE_CREATION_FAILED,
} from './AddWikiSubpageDialog'
import DeleteWikiPageDialog from './DeleteWikiPageDialog'
import EditWikiPageDialog from './EditWikiPageDialog'
import {
  canEditProjectWiki,
  canEntityHaveWiki,
  getWikiPageActionStates,
  WikiPageActionName,
  WikiPagePermissions,
} from './wikiPageActionStates'
import WikiSourceDialog from './WikiSourceDialog'

/** The title of the root page that Add Wiki Subpage creates for an owner without one */
export const NEW_ROOT_WIKI_PAGE_TITLE = 'Root'

export type UseWikiPageActionsOptions = {
  /** The entity wiki page on screen; the owner's root page when it names none */
  wikiPage: WikiPageOrRootReference
  /** The type of the entity that owns the wiki */
  entityType: EntityType
  /** The user's permissions on the entity */
  permissions: WikiPagePermissions
  /** The path of a page of the wiki; of the wiki's root page when `wikiPageId` is undefined */
  getWikiPagePath: (wikiPageId?: string) => string
  /** Whether to look up the wiki; false where the host shows none of the actions. Defaults to true. */
  enabled?: boolean
}

export type UseWikiPageActionsResult = {
  /** Every wiki page action, in the order SynapseWebClient listed them, in the entity action menu's shape */
  actions: Record<WikiPageActionName, ActionConfiguration>
  /** The dialogs the actions open; render them anywhere */
  dialogs: ReactNode
  /** Whether the user chose to reorder the wiki's pages; show `WikiPageOrderEditor` while true */
  isReorderingPages: boolean
  stopReorderingPages: () => void
}

type OpenDialog =
  | { type: 'source' | 'addSubpage'; wikiPageId: string }
  | { type: 'delete'; wikiPageId: string; isFromEditor: boolean }

const EMPTY_WIKI_PAGE: CreateWikiPageInput['wikiPage'] = {
  title: '',
  markdown: '',
  attachmentFileHandleIds: [],
}

/**
 * The actions SynapseWebClient offered on an entity's wiki page — Edit Wiki, Wiki Source, Add Wiki Subpage, Edit Wiki
 * Page Order and Delete Wiki Page — with its rules for when each is shown and enabled, and the dialogs they open, so a
 * host can offer them wherever it likes.
 */
export function useWikiPageActions(
  options: UseWikiPageActionsOptions,
): UseWikiPageActionsResult {
  const {
    wikiPage,
    entityType,
    permissions,
    getWikiPagePath,
    enabled = true,
  } = options
  const { ownerObjectType, ownerObjectId } = wikiPage
  const { canEdit, canDelete } = permissions
  const canHaveWiki = enabled && canEntityHaveWiki(entityType)
  const navigate = useNavigate()

  const { setIsEditing } = useGlobalIsEditingContext()
  const [openDialog, setOpenDialog] = useState<OpenDialog>()
  const [editingWikiPageId, setEditingWikiPageId] = useState<string>()
  const [isReorderingPages, setIsReorderingPages] = useState(false)

  const { data: rootWikiPageKey } = useGetRootWikiPageKey(
    ownerObjectType,
    ownerObjectId,
    { enabled: canHaveWiki },
  )
  const hasNoWiki = rootWikiPageKey === null
  const currentWikiPageId = wikiPage.wikiPageId ?? rootWikiPageKey?.wikiPageId
  const { data: headers } = useGetWikiHeaderTree(
    ownerObjectType,
    ownerObjectId,
    {
      enabled:
        canHaveWiki &&
        canEditProjectWiki(entityType, canEdit) &&
        Boolean(rootWikiPageKey),
    },
  )

  const toReference = (wikiPageId: string): WikiPageReference => ({
    ownerObjectType,
    ownerObjectId,
    wikiPageId,
  })

  const navigateToPage = (wikiPageId?: string) =>
    void navigate(getWikiPagePath(wikiPageId))

  const { mutate: createRootPageToEdit, isPending: isCreatingRootPage } =
    useCreateWikiPage({
      onSuccess: page => setEditingWikiPageId(page.id),
      onError: error => displayToast(error.reason, 'danger'),
    })

  const {
    mutate: createSubpage,
    isPending: isCreatingSubpage,
    error: createSubpageError,
    reset: resetCreateSubpage,
  } = useCreateWikiPage({
    onSuccess: (page, { wikiPage: { title } }) => {
      setOpenDialog(undefined)
      displayToast(`'${title}' Page Added`, 'success')
      navigateToPage(page.id)
    },
  })

  const addSubpage = (
    title: string,
    parentWikiId?: string,
    onError?: (error: SynapseClientError) => void,
  ) =>
    createSubpage(
      {
        ownerObjectType,
        ownerObjectId,
        wikiPage: { ...EMPTY_WIKI_PAGE, title, parentWikiId },
      },
      { onError },
    )

  const states = getWikiPageActionStates({
    entityType,
    permissions,
    rootWikiPageId: hasNoWiki ? null : rootWikiPageKey?.wikiPageId,
    currentWikiPageId,
    pageCount: headers?.length ?? 0,
    isCreatingRootPage,
    isCreatingSubpage,
  })

  const actions: UseWikiPageActionsResult['actions'] = {
    EDIT_WIKI_PAGE: {
      ...states.EDIT_WIKI_PAGE,
      onClick: () => {
        if (currentWikiPageId) {
          setEditingWikiPageId(currentWikiPageId)
        } else {
          createRootPageToEdit({
            ownerObjectType,
            ownerObjectId,
            wikiPage: EMPTY_WIKI_PAGE,
          })
        }
      },
    },
    VIEW_WIKI_SOURCE: {
      ...states.VIEW_WIKI_SOURCE,
      onClick: () =>
        currentWikiPageId &&
        setOpenDialog({ type: 'source', wikiPageId: currentWikiPageId }),
    },
    ADD_WIKI_SUBPAGE: {
      ...states.ADD_WIKI_SUBPAGE,
      onClick: () => {
        // A page named in the URL of an owner without a root page; the new page becomes the root
        if (hasNoWiki) {
          addSubpage(NEW_ROOT_WIKI_PAGE_TITLE, undefined, error =>
            displayToast(
              `${ERROR_PAGE_CREATION_FAILED}: ${error.reason}`,
              'danger',
            ),
          )
          return
        }
        if (currentWikiPageId) {
          resetCreateSubpage()
          setOpenDialog({ type: 'addSubpage', wikiPageId: currentWikiPageId })
        }
      },
    },
    REORDER_WIKI_SUBPAGES: {
      ...states.REORDER_WIKI_SUBPAGES,
      onClick: () => setIsReorderingPages(true),
    },
    DELETE_WIKI_PAGE: {
      ...states.DELETE_WIKI_PAGE,
      onClick: () =>
        currentWikiPageId &&
        setOpenDialog({
          type: 'delete',
          wikiPageId: currentWikiPageId,
          isFromEditor: false,
        }),
    },
  }

  const closeDialog = () => setOpenDialog(undefined)

  const dialogs = (
    <>
      {editingWikiPageId && (
        <EditWikiPageDialog
          key={editingWikiPageId}
          wikiPage={toReference(editingWikiPageId)}
          onDelete={
            canDelete
              ? () =>
                  setOpenDialog({
                    type: 'delete',
                    wikiPageId: editingWikiPageId,
                    isFromEditor: true,
                  })
              : undefined
          }
          onClose={() => setEditingWikiPageId(undefined)}
        />
      )}
      {openDialog?.type === 'source' && (
        <WikiSourceDialog
          wikiPage={toReference(openDialog.wikiPageId)}
          onClose={closeDialog}
        />
      )}
      {openDialog?.type === 'addSubpage' && (
        <AddWikiSubpageDialog
          isCreating={isCreatingSubpage}
          error={createSubpageError}
          onCreate={title => addSubpage(title, openDialog.wikiPageId)}
          onCancel={closeDialog}
        />
      )}
      {openDialog?.type === 'delete' && (
        <DeleteWikiPageDialog
          wikiPage={toReference(openDialog.wikiPageId)}
          onCancel={closeDialog}
          onDeleted={parentWikiId => {
            if (openDialog.isFromEditor) {
              // The editor closes as the page is left, so the host must not ask about the deleted page's changes
              setIsEditing(false)
              setEditingWikiPageId(undefined)
            }
            closeDialog()
            navigateToPage(parentWikiId)
          }}
        />
      )}
    </>
  )

  return {
    actions,
    dialogs,
    isReorderingPages,
    stopReorderingPages: () => setIsReorderingPages(false),
  }
}

export default useWikiPageActions
