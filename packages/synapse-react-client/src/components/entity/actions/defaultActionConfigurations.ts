import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { WIKI_PAGE_ACTION_TEXT } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import { ENTITY_ACTION_NAMES, EntityActionName } from './entityActionNames'

export const DEFAULT_ENTITY_ACTION_TEXT: Record<EntityActionName, string> = {
  SHOW_TABLE_SCHEMA: 'Schema',
  SHOW_VIEW_SCOPE: 'Scope',
  EDIT_ENTITYREF_COLLECTION_ITEMS: 'Edit Items',
  UPLOAD_TABLE_DATA: 'Upload Data to Table',
  EDIT_TABLE_DATA: 'Edit Table',
  CREATE_NEW_GRID: 'Working Copy',
  TOGGLE_FULL_TEXT_SEARCH: 'Enable Full Text Search',
  EDIT_DEFINING_SQL: 'Edit Defining SQL',
  VIEW_DEFINING_SQL: 'View Defining SQL',
  ADD_CONDITIONS_FOR_USE: 'Add Conditions for Use',
  VIEW_SHARING_SETTINGS: 'Share',
  CHANGE_ENTITY_NAME: 'Rename',
  EDIT_PROJECT_METADATA: 'Edit Project Metadata',
  EDIT_FILE_METADATA: 'Edit File Metadata',
  CHANGE_STORAGE_LOCATION: 'Change Storage Location',
  SUBMIT_TO_CHALLENGE: 'Submit to Challenge',
  MOVE_ENTITY: 'Move',
  DELETE_ENTITY: 'Delete',
  ...WIKI_PAGE_ACTION_TEXT,
  CREATE_LINK: 'Save Link',
  UPLOAD_NEW_FILE: 'Upload',
  EDIT_PROVENANCE: 'Edit Provenance',
  CREATE_OR_UPDATE_DOI: 'Create or Update DOI',
  ADD_EVALUATION_QUEUE: 'Add Evaluation Queue',
  CREATE_CHALLENGE: 'Run Challenge',
  DELETE_CHALLENGE: 'Delete Challenge',
  APPROVE_USER_ACCESS: 'Change User Access (ACT)',
  CHANGE_OPEN_DATA: 'Allow Anonymous Download (ACT)',
  PROJECT_DISPLAY: 'Project Display Settings',
  MANAGE_ACCESS_REQUIREMENTS: 'Manage Access Requirements (ACT)',
  SHOW_ANNOTATIONS: 'Annotations',
  SHOW_VERSION_HISTORY: 'Version History',
  UPLOAD_FILE: 'Upload/Link File',
  SHARE_THIS_PAGE: 'Share',
  CREATE_FOLDER: 'New Folder',
  UPLOAD_TABLE: 'Upload Table',
  ADD_TABLE: 'Table/View',
  ADD_DATASET: 'Add Dataset',
  ADD_DATASET_COLLECTION: 'Add Dataset Collection',
  FOLLOW: 'Follow',
  CREATE_THREAD: 'Create New Thread',
  SHOW_DELETED_THREADS: 'Show Deleted Threads',
  EDIT_THREAD: 'Edit Thread',
  PIN_THREAD: 'Pin Thread',
  DELETE_THREAD: 'Delete Thread',
  RESTORE_THREAD: 'Restore Thread',
  CREATE_EXTERNAL_DOCKER_REPO: 'External Repository',
  ADD_DOCKER_COMMIT: 'Add a Commit',
  CREATE_TABLE_VERSION: 'Create a New Table/View Version',
  SHOW_PROJECT_STATS: 'Show Project Statistics',
  REPORT_VIOLATION: 'Report Violation',
  DOWNLOAD_FILE: 'Download File',
  ADD_TO_DOWNLOAD_CART: 'Add to Download List',
  SHOW_PROGRAMMATIC_OPTIONS: 'Programmatic Options',
  OPEN_EXTERNAL_FILE: 'Open Link',
}

/**
 * Every action with its default text, hidden. Action logic and other widgets show and configure the
 * actions that apply.
 */
export function getDefaultActionConfigurations(): Record<
  EntityActionName,
  ActionConfiguration
> {
  return Object.fromEntries(
    ENTITY_ACTION_NAMES.map(name => [
      name,
      { visible: false, text: DEFAULT_ENTITY_ACTION_TEXT[name] },
    ]),
  ) as Record<EntityActionName, ActionConfiguration>
}
