import { EntityType } from '@sage-bionetworks/synapse-client'
import { describe, expect, it } from 'vitest'
import {
  CERTIFICATION_QUIZ_PATH,
  DOWNLOAD_CART_PATH,
  getAccessRequirementsPath,
  getChallengePath,
  getDeleteRedirectPath,
  getGridSessionPath,
  getLinkContainerPath,
  getSnapshotPath,
  LOGIN_PATH,
} from './entityActionPaths'

const PARENT_ID = 'syn2'
const MY_PROJECTS_PATH = '/Profile:v/projects'

/** Where deleting an entity with a parent sends the user */
const DELETE_REDIRECT_PATHS: Record<EntityType, string> = {
  [EntityType.project]: MY_PROJECTS_PATH,
  [EntityType.folder]: `/Synapse:${PARENT_ID}/files/`,
  [EntityType.file]: `/Synapse:${PARENT_ID}/files/`,
  [EntityType.recordset]: `/Synapse:${PARENT_ID}/files/`,
  [EntityType.link]: `/Synapse:${PARENT_ID}`,
  [EntityType.dockerrepo]: `/Synapse:${PARENT_ID}/docker/`,
  [EntityType.table]: `/Synapse:${PARENT_ID}/tables/`,
  [EntityType.entityview]: `/Synapse:${PARENT_ID}/tables/`,
  [EntityType.submissionview]: `/Synapse:${PARENT_ID}/tables/`,
  [EntityType.materializedview]: `/Synapse:${PARENT_ID}/tables/`,
  [EntityType.virtualtable]: `/Synapse:${PARENT_ID}/tables/`,
  [EntityType.dataset]: `/Synapse:${PARENT_ID}/datasets/`,
  [EntityType.datasetcollection]: `/Synapse:${PARENT_ID}/datasets/`,
  [EntityType.searchindex]: `/Synapse:${PARENT_ID}`,
}

describe('entityActionPaths', () => {
  it.each(Object.values(EntityType))(
    'sends the user to where a deleted %s was listed',
    entityType => {
      expect(getDeleteRedirectPath({ entityType, parentId: PARENT_ID })).toBe(
        DELETE_REDIRECT_PATHS[entityType],
      )
    },
  )

  it('sends the user to their projects after deleting an entity without a parent', () => {
    expect(
      getDeleteRedirectPath({
        entityType: EntityType.folder,
        parentId: undefined,
      }),
    ).toBe(MY_PROJECTS_PATH)
  })

  it('builds the paths of the places actions go to', () => {
    expect(LOGIN_PATH).toBe('/LoginPlace:0')
    expect(CERTIFICATION_QUIZ_PATH).toBe('/Quiz:Certification')
    expect(DOWNLOAD_CART_PATH).toBe('/DownloadCart:0')
    expect(getLinkContainerPath('syn9')).toBe('/Synapse:syn9/files/')
    expect(getChallengePath('syn9')).toBe('/Synapse:syn9/challenge/')
    expect(getAccessRequirementsPath('syn9')).toBe(
      '/AccessRequirements:ID=syn9&TYPE=ENTITY',
    )
    expect(getGridSessionPath('abc 1')).toBe('/Grid:default?sessionId=abc%201')
  })

  it.each([
    [EntityType.table, '/Synapse:syn1.4/tables/'],
    [EntityType.entityview, '/Synapse:syn1.4/tables/'],
    [EntityType.dataset, '/Synapse:syn1.4/datasets/'],
    [EntityType.datasetcollection, '/Synapse:syn1.4/datasets/'],
  ])('shows a new version of a %s in its project area', (entityType, path) => {
    expect(getSnapshotPath('syn1', entityType, 4)).toBe(path)
  })
})
