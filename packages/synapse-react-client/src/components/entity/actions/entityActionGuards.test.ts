import { EntityType } from '@sage-bionetworks/synapse-client'
import { describe, expect, it } from 'vitest'
import {
  ENTITY_ACTION_GUARDS,
  EntityActionGuard,
  GuardedActionName,
} from './entityActionGuards'

/**
 * The preflight check SynapseWebClient's handler ran for each action ("Handler (preflight)" in the SWC-8189 research
 * inventory); any action not listed runs with no check
 */
const PREFLIGHT_BY_ACTION: Partial<
  Record<GuardedActionName, EntityActionGuard['preflight']>
> = {
  CHANGE_ENTITY_NAME: 'update',
  EDIT_PROJECT_METADATA: 'update',
  EDIT_FILE_METADATA: 'update',
  SUBMIT_TO_CHALLENGE: 'update',
  MOVE_ENTITY: 'update',
  CREATE_LINK: 'update',
  EDIT_PROVENANCE: 'update',
  EDIT_DEFINING_SQL: 'update',
  TOGGLE_FULL_TEXT_SEARCH: 'update',
  CREATE_TABLE_VERSION: 'update',
  SHOW_PROJECT_STATS: 'update',
  EDIT_WIKI_PAGE: 'update',
  ADD_WIKI_SUBPAGE: 'update',
  CHANGE_STORAGE_LOCATION: 'upload',
  UPLOAD_NEW_FILE: 'upload',
  UPLOAD_FILE: 'upload',
  CREATE_FOLDER: 'upload',
  // TableEntityWidgetV2.onUploadTableData: checkUploadToEntity
  UPLOAD_TABLE_DATA: 'upload',
  DELETE_ENTITY: 'delete',
  DELETE_CHALLENGE: 'delete',
  UPLOAD_TABLE: { create: EntityType.table, upload: true },
  ADD_TABLE: { create: EntityType.table },
  ADD_DATASET: { create: EntityType.dataset },
  ADD_DATASET_COLLECTION: { create: EntityType.dataset },
  CREATE_EXTERNAL_DOCKER_REPO: { create: EntityType.dockerrepo },
}

const GUARDED_ACTIONS = Object.keys(ENTITY_ACTION_GUARDS) as GuardedActionName[]

describe('ENTITY_ACTION_GUARDS', () => {
  it.each(GUARDED_ACTIONS)('runs %s behind its preflight check', action => {
    expect(ENTITY_ACTION_GUARDS[action].preflight).toEqual(
      PREFLIGHT_BY_ACTION[action] ?? 'none',
    )
  })
})
