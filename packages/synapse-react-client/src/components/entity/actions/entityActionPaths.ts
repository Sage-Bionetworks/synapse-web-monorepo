import { isEntityRefCollectionViewType } from '@/utils/functions/EntityTypeUtils'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { CURRENT_USER_PROFILE_ID } from '@/utils/places/ProfilePlaceToken'
import {
  EntityArea,
  getSynapsePlacePath,
} from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'

export const LOGIN_PATH = getPlacePath('LoginPlace', '0')

export const CERTIFICATION_QUIZ_PATH = getPlacePath('Quiz', 'Certification')

export const DOWNLOAD_CART_PATH = getPlacePath('DownloadCart', '0')

/** The page where ACT members manage the access requirements of an entity */
export function getAccessRequirementsPath(entityId: string): string {
  return getPlacePath('AccessRequirements', `ID=${entityId}&TYPE=ENTITY`)
}

export type DeleteRedirectPathInput = {
  entityType: EntityType
  parentId: string | undefined
}

/**
 * Where the user goes once an entity is deleted: the area of its parent's project that listed it, or, for a
 * project or an entity without a parent, the signed-in user's projects
 */
export function getDeleteRedirectPath(input: DeleteRedirectPathInput): string {
  const { entityType, parentId } = input
  if (parentId == null || entityType === EntityType.project) {
    return getPlacePath('Profile', `${CURRENT_USER_PROFILE_ID}/projects`)
  }
  return getSynapsePlacePath({
    entityId: parentId,
    area: getParentAreaOfDeletedEntity(entityType),
  })
}

function getParentAreaOfDeletedEntity(
  entityType: EntityType,
): EntityArea | undefined {
  switch (entityType) {
    case EntityType.dataset:
    case EntityType.datasetcollection:
      return 'datasets'
    case EntityType.table:
    case EntityType.entityview:
    case EntityType.submissionview:
    case EntityType.materializedview:
    case EntityType.virtualtable:
      return 'tables'
    case EntityType.dockerrepo:
      return 'docker'
    case EntityType.file:
    case EntityType.recordset:
    case EntityType.folder:
      return 'files'
    case EntityType.project:
    case EntityType.link:
    case EntityType.searchindex:
      return undefined
    default:
      throw new Error(`Unknown entity type: ${entityType as string}`)
  }
}

/** The container a new link was saved in, shown in the "Link saved." toast */
export function getLinkContainerPath(containerId: string): string {
  return getSynapsePlacePath({ entityId: containerId, area: 'files' })
}

/** The new version of a table, view, dataset or dataset collection, in the project area that lists it */
export function getSnapshotPath(
  entityId: string,
  entityType: EntityType,
  versionNumber: number,
): string {
  return getSynapsePlacePath({
    entityId,
    versionNumber,
    area: isEntityRefCollectionViewType(entityType) ? 'datasets' : 'tables',
  })
}

/** The Challenge area of a project */
export function getChallengePath(projectId: string): string {
  return getSynapsePlacePath({ entityId: projectId, area: 'challenge' })
}

/** The page that edits a Working Copy (grid session) */
export function getGridSessionPath(sessionId: string): string {
  return getPlacePath(
    'Grid',
    `default?sessionId=${encodeURIComponent(sessionId)}`,
  )
}
