import type { WikiPageActionName } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import { EntityType } from '@sage-bionetworks/synapse-client'
import type { HostOwnedEntityActionName } from './entityActionNames'
import type { EntityActionStateName } from './entityActionStates'
import type { PreflightCheck } from './useEntityActionPreflight'

/** Download actions; their clicks need no preflight check and work out their own access */
type DownloadActionName =
  | 'DOWNLOAD_FILE'
  | 'OPEN_EXTERNAL_FILE'
  | 'ADD_TO_DOWNLOAD_CART'
  | 'SHOW_PROGRAMMATIC_OPTIONS'

/** The actions whose click the entity action logic runs, behind a guard */
export type GuardedActionName = Exclude<
  EntityActionStateName | WikiPageActionName,
  HostOwnedEntityActionName | DownloadActionName
>

export type EntityActionGuard = {
  /** What Synapse requires of the user before the action runs */
  preflight: PreflightCheck
}

/** What runs before each action SynapseWebClient's entity action controller handled */
export const ENTITY_ACTION_GUARDS: Record<
  GuardedActionName,
  EntityActionGuard
> = {
  VIEW_SHARING_SETTINGS: { preflight: 'none' },
  SHARE_THIS_PAGE: { preflight: 'none' },
  CHANGE_ENTITY_NAME: { preflight: 'update' },
  EDIT_PROJECT_METADATA: { preflight: 'update' },
  EDIT_FILE_METADATA: { preflight: 'update' },
  CHANGE_STORAGE_LOCATION: { preflight: 'upload' },
  SUBMIT_TO_CHALLENGE: { preflight: 'update' },
  MOVE_ENTITY: { preflight: 'update' },
  DELETE_ENTITY: { preflight: 'delete' },
  CREATE_LINK: { preflight: 'update' },
  UPLOAD_NEW_FILE: { preflight: 'upload' },
  UPLOAD_FILE: { preflight: 'upload' },
  CREATE_FOLDER: { preflight: 'upload' },
  EDIT_PROVENANCE: { preflight: 'update' },
  CREATE_OR_UPDATE_DOI: { preflight: 'none' },
  ADD_CONDITIONS_FOR_USE: { preflight: 'none' },
  CREATE_CHALLENGE: { preflight: 'none' },
  DELETE_CHALLENGE: { preflight: 'delete' },
  EDIT_DEFINING_SQL: { preflight: 'update' },
  VIEW_DEFINING_SQL: { preflight: 'none' },
  TOGGLE_FULL_TEXT_SEARCH: { preflight: 'update' },
  UPLOAD_TABLE_DATA: { preflight: 'upload' },
  CREATE_TABLE_VERSION: { preflight: 'update' },
  UPLOAD_TABLE: {
    preflight: { create: EntityType.table, upload: true },
  },
  ADD_TABLE: { preflight: { create: EntityType.table } },
  ADD_DATASET: { preflight: { create: EntityType.dataset } },
  // Synapse checks a collection's creation as a dataset's
  ADD_DATASET_COLLECTION: { preflight: { create: EntityType.dataset } },
  CREATE_EXTERNAL_DOCKER_REPO: {
    preflight: { create: EntityType.dockerrepo },
  },
  ADD_DOCKER_COMMIT: { preflight: 'none' },
  SHOW_PROJECT_STATS: { preflight: 'update' },
  SHOW_ANNOTATIONS: { preflight: 'none' },
  APPROVE_USER_ACCESS: { preflight: 'none' },
  CHANGE_OPEN_DATA: { preflight: 'none' },
  MANAGE_ACCESS_REQUIREMENTS: { preflight: 'none' },
  REPORT_VIOLATION: { preflight: 'none' },
  EDIT_WIKI_PAGE: { preflight: 'update' },
  VIEW_WIKI_SOURCE: { preflight: 'none' },
  ADD_WIKI_SUBPAGE: { preflight: 'update' },
  DELETE_WIKI_PAGE: { preflight: 'none' },
}
