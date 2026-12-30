import { convertToConcreteEntityType } from '@/utils/functions/EntityTypeUtils'
import { normalizeNumericId } from '@/utils/functions/StringUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  EntityBundle,
  RestrictionLevel,
  UserEntityPermissions,
} from '@sage-bionetworks/synapse-types'
import { mockFileHandle } from '../mock_file_handle'
import { MOCK_USER_ID } from '../user/mock_user_profile'
import mockProjectEntityData from './mockProject'

/** The entity every mock entity action menu bundle describes */
export const MOCK_ENTITY_ACTIONS_ENTITY_ID = 'syn8189001'
export const MOCK_ENTITY_ACTIONS_PROJECT_ID = 'syn8189000'
export const MOCK_ENTITY_ACTIONS_ENTITY_NAME = 'Entity with actions'

/** Every permission the entity action menu reads, granted */
export const ALL_ENTITY_ACTION_PERMISSIONS: UserEntityPermissions = {
  canView: true,
  canEdit: true,
  canMove: true,
  canAddChild: true,
  canCertifiedUserEdit: true,
  canCertifiedUserAddChild: true,
  isCertifiedUser: true,
  canChangePermissions: true,
  canChangeSettings: true,
  canDelete: true,
  canDownload: true,
  canUpload: true,
  canEnableInheritance: true,
  ownerPrincipalId: MOCK_USER_ID,
  canPublicRead: true,
  canModerate: true,
  isCertificationRequired: true,
  isEntityOpenData: false,
  isUserDataContributor: true,
}

/**
 * A bundle of an entity of the given type, at its latest version, that the user may do anything with: the input of
 * the entity action menu. A project is its own project; anything else is in a project.
 */
export function getMockEntityActionBundle(
  entityType: EntityType,
  overrides: Partial<EntityBundle> = {},
): EntityBundle {
  const isProject = entityType === EntityType.project
  const concreteType = convertToConcreteEntityType(entityType)
  const entity: Entity & Record<string, unknown> = {
    id: isProject
      ? MOCK_ENTITY_ACTIONS_PROJECT_ID
      : MOCK_ENTITY_ACTIONS_ENTITY_ID,
    name: MOCK_ENTITY_ACTIONS_ENTITY_NAME,
    etag: '00000000-0000-0000-0000-000000000000',
    parentId: isProject ? 'syn4489' : MOCK_ENTITY_ACTIONS_PROJECT_ID,
    concreteType,
    versionNumber: 1,
    isLatestVersion: true,
    dataFileHandleId: mockFileHandle.id,
    definingSQL: `SELECT * FROM ${MOCK_ENTITY_ACTIONS_PROJECT_ID}`,
    isSearchEnabled: false,
  }
  return {
    entity,
    entityType,
    fileHandles: [mockFileHandle],
    annotations: {
      id: entity.id!,
      etag: entity.etag!,
      annotations: {},
    },
    rootWikiId: undefined,
    fileName: mockFileHandle.fileName,
    benefactorAcl: mockProjectEntityData.bundle.accessControlList!,
    permissions: ALL_ENTITY_ACTION_PERMISSIONS,
    threadCount: 0,
    path: {
      path: [
        {
          name: 'root',
          id: 'syn4489',
          type: 'org.sagebionetworks.repo.model.Folder',
        },
        {
          name: 'Project',
          id: MOCK_ENTITY_ACTIONS_PROJECT_ID,
          type: 'org.sagebionetworks.repo.model.Project',
        },
        ...(isProject
          ? []
          : [{ name: entity.name, id: entity.id!, type: concreteType }]),
      ],
    },
    restrictionInformation: {
      objectId: normalizeNumericId(entity.id!),
      restrictionDetails: [],
      restrictionLevel: RestrictionLevel.OPEN,
      hasUnmetAccessRequirement: false,
    },
    hasChildren: false,
    ...overrides,
  }
}
