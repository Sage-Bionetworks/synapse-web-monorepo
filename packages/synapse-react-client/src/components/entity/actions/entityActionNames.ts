import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'

/** Every action in SynapseWebClient's entity action menu, in the order of its `Action` enum */
export const ENTITY_ACTION_NAMES = [
  'SHOW_TABLE_SCHEMA',
  'SHOW_VIEW_SCOPE',
  'EDIT_ENTITYREF_COLLECTION_ITEMS',
  'UPLOAD_TABLE_DATA',
  'EDIT_TABLE_DATA',
  'CREATE_NEW_GRID',
  'TOGGLE_FULL_TEXT_SEARCH',
  'EDIT_DEFINING_SQL',
  'VIEW_DEFINING_SQL',
  'ADD_CONDITIONS_FOR_USE',
  'VIEW_SHARING_SETTINGS',
  'CHANGE_ENTITY_NAME',
  'EDIT_PROJECT_METADATA',
  'EDIT_FILE_METADATA',
  'CHANGE_STORAGE_LOCATION',
  'SUBMIT_TO_CHALLENGE',
  'MOVE_ENTITY',
  'DELETE_ENTITY',
  'EDIT_WIKI_PAGE',
  'DELETE_WIKI_PAGE',
  'VIEW_WIKI_SOURCE',
  'ADD_WIKI_SUBPAGE',
  'REORDER_WIKI_SUBPAGES',
  'CREATE_LINK',
  'UPLOAD_NEW_FILE',
  'EDIT_PROVENANCE',
  'CREATE_OR_UPDATE_DOI',
  'ADD_EVALUATION_QUEUE',
  'CREATE_CHALLENGE',
  'DELETE_CHALLENGE',
  'APPROVE_USER_ACCESS',
  'CHANGE_OPEN_DATA',
  'PROJECT_DISPLAY',
  'MANAGE_ACCESS_REQUIREMENTS',
  'SHOW_ANNOTATIONS',
  'SHOW_VERSION_HISTORY',
  'UPLOAD_FILE',
  'SHARE_THIS_PAGE',
  'CREATE_FOLDER',
  'UPLOAD_TABLE',
  'ADD_TABLE',
  'ADD_DATASET',
  'ADD_DATASET_COLLECTION',
  'FOLLOW',
  'CREATE_THREAD',
  'SHOW_DELETED_THREADS',
  'EDIT_THREAD',
  'PIN_THREAD',
  'DELETE_THREAD',
  'RESTORE_THREAD',
  'CREATE_EXTERNAL_DOCKER_REPO',
  'ADD_DOCKER_COMMIT',
  'CREATE_TABLE_VERSION',
  'SHOW_PROJECT_STATS',
  'REPORT_VIOLATION',
  'DOWNLOAD_FILE',
  'ADD_TO_DOWNLOAD_CART',
  'SHOW_PROGRAMMATIC_OPTIONS',
  'OPEN_EXTERNAL_FILE',
] as const

export type EntityActionName = (typeof ENTITY_ACTION_NAMES)[number]

/**
 * Configurations keyed by entity action name, e.g. the actions a host supplies itself. Each sets only the fields it
 * names, such as a host-owned action's `onClick`, over the computed configuration.
 */
export type EntityActionConfigurationMap = Partial<
  Record<EntityActionName, Partial<ActionConfiguration>>
>

/**
 * Actions whose rules (visible, text) are computed with the others, but whose click the host supplies because they
 * open UI on the host's page: a table's schema, scope, items and bulk editor, a working copy of the query on screen,
 * version history, evaluation queues and the wiki's page order editor
 */
export const HOST_OWNED_ENTITY_ACTIONS = [
  'SHOW_TABLE_SCHEMA',
  'SHOW_VIEW_SCOPE',
  'EDIT_ENTITYREF_COLLECTION_ITEMS',
  'EDIT_TABLE_DATA',
  'CREATE_NEW_GRID',
  'SHOW_VERSION_HISTORY',
  'ADD_EVALUATION_QUEUE',
  'REORDER_WIKI_SUBPAGES',
] as const satisfies readonly EntityActionName[]

export type HostOwnedEntityActionName =
  (typeof HOST_OWNED_ENTITY_ACTIONS)[number]

export const isHostOwnedEntityAction = (
  name: EntityActionName,
): name is HostOwnedEntityActionName =>
  (HOST_OWNED_ENTITY_ACTIONS as readonly EntityActionName[]).includes(name)
