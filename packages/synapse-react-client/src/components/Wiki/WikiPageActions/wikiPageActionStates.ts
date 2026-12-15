import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { entityTypeToFriendlyName } from '@/utils/functions/EntityTypeUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import type { EntityActionName } from '@/components/entity/actions/entityActionNames'

/** The wiki page actions, named as SynapseWebClient's entity action menu names them */
export type WikiPageActionName = Extract<
  EntityActionName,
  | 'EDIT_WIKI_PAGE'
  | 'VIEW_WIKI_SOURCE'
  | 'ADD_WIKI_SUBPAGE'
  | 'REORDER_WIKI_SUBPAGES'
  | 'DELETE_WIKI_PAGE'
>

export const WIKI_PAGE_ACTION_TEXT: Record<WikiPageActionName, string> = {
  EDIT_WIKI_PAGE: 'Edit Wiki',
  VIEW_WIKI_SOURCE: 'Wiki Source',
  ADD_WIKI_SUBPAGE: 'Add Wiki Subpage',
  REORDER_WIKI_SUBPAGES: 'Edit Wiki Page Order',
  DELETE_WIKI_PAGE: 'Delete Wiki Page',
}

export type WikiPageActionState = Required<
  Pick<ActionConfiguration, 'visible' | 'text' | 'disabled'>
> &
  Pick<ActionConfiguration, 'tooltipText'>

export type WikiPagePermissions = {
  /** Whether the user may edit the entity; Edit Wiki alone also needs the user to be certified */
  canEdit: boolean
  /** Whether the user may edit the entity and is certified, which Edit Wiki needs */
  canCertifiedUserEdit: boolean
  canDelete: boolean
}

export type WikiPageActionStatesInput = {
  /** The type of the entity that owns the wiki */
  entityType: EntityType
  permissions: WikiPagePermissions
  /** The ID of the owner's root page; null when the owner has no wiki, undefined until it is known */
  rootWikiPageId: string | null | undefined
  /** The page on screen; undefined until it is known */
  currentWikiPageId: string | undefined
  /** How many pages the wiki has, as far as is known */
  pageCount: number
  isCreatingRootPage: boolean
  isCreatingSubpage: boolean
}

/** Whether an entity of this type has its own wiki; a link shows its target's wiki */
export function canEntityHaveWiki(entityType: EntityType): boolean {
  return entityType !== EntityType.link
}

/**
 * Whether an entity of this type has a project wiki: subpages, and so their order and deleting a page with its
 * subpages, belong to a project's wiki
 */
export function isProjectWiki(entityType: EntityType): boolean {
  return entityType === EntityType.project
}

/** Whether the user may edit an entity's project wiki: add subpages and change their order */
export function canEditProjectWiki(
  entityType: EntityType,
  canEdit: boolean,
): boolean {
  return isProjectWiki(entityType) && canEdit
}

/**
 * SynapseWebClient's rules for which wiki page actions are shown and enabled, and why one is disabled, in the order it
 * listed them.
 */
export function getWikiPageActionStates(
  input: WikiPageActionStatesInput,
): Record<WikiPageActionName, WikiPageActionState> {
  const {
    entityType,
    permissions: { canEdit, canCertifiedUserEdit, canDelete },
    rootWikiPageId,
    currentWikiPageId,
    pageCount,
    isCreatingRootPage,
    isCreatingSubpage,
  } = input
  const canHaveWiki = canEntityHaveWiki(entityType)
  const canEditSubpages = canEditProjectWiki(entityType, canEdit)
  const hasNoWiki = rootWikiPageId === null

  return {
    EDIT_WIKI_PAGE: {
      text: WIKI_PAGE_ACTION_TEXT.EDIT_WIKI_PAGE,
      visible: canHaveWiki && canCertifiedUserEdit,
      // Until the root page is known, it isn't known whether to open it or create it
      disabled: (!currentWikiPageId && !hasNoWiki) || isCreatingRootPage,
    },
    VIEW_WIKI_SOURCE: {
      text: WIKI_PAGE_ACTION_TEXT.VIEW_WIKI_SOURCE,
      visible: canHaveWiki,
      disabled: !rootWikiPageId || !currentWikiPageId,
      tooltipText: hasNoWiki
        ? `This ${entityTypeToFriendlyName(entityType)} has no wiki.`
        : undefined,
    },
    ADD_WIKI_SUBPAGE: {
      text: WIKI_PAGE_ACTION_TEXT.ADD_WIKI_SUBPAGE,
      visible: canEditSubpages && Boolean(currentWikiPageId),
      disabled: isCreatingSubpage,
    },
    REORDER_WIKI_SUBPAGES: {
      text: WIKI_PAGE_ACTION_TEXT.REORDER_WIKI_SUBPAGES,
      visible: canEditSubpages && pageCount > 1,
      disabled: false,
    },
    DELETE_WIKI_PAGE: {
      text: WIKI_PAGE_ACTION_TEXT.DELETE_WIKI_PAGE,
      visible: isProjectWiki(entityType) && canDelete,
      disabled: !currentWikiPageId,
    },
  }
}
