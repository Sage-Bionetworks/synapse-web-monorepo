import type {
  ActionConfiguration,
  MenuConfigurationMap,
} from '@/components/entity/page/action_menu/EntityActionMenu'
import type { WikiPageActionName } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import {
  entityTypeToFriendlyName,
  hasDefiningSqlType,
  isEntityRefCollectionViewType,
  isEntityView,
  isFileBackedType,
  isTable as isTableModel,
  isTableType,
  isVersionableEntityType,
} from '@/utils/functions/EntityTypeUtils'
import type { EntityArea } from '@/utils/places/SynapsePlaceToken'
import {
  isExternalFileHandle as isExternalFileHandleModel,
  isFileEntity as isFileEntityModel,
} from '@/utils/types/IsType'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Action,
  ENTITY_VIEW_TYPE_MASK_FILE,
  ENTITY_VIEW_TYPE_MASK_PROJECT,
  EntityBundle,
  FileHandle,
  RestrictionInformationResponse,
  RestrictionLevel,
  UserBundle,
} from '@sage-bionetworks/synapse-types'
import { DEFAULT_ENTITY_ACTION_TEXT } from './defaultActionConfigurations'
import { EntityActionName } from './entityActionNames'

export type EntityActionState = Required<
  Pick<ActionConfiguration, 'visible' | 'text'>
> &
  Pick<ActionConfiguration, 'disabled' | 'tooltipText'>

/** The actions whose rules belong to the entity's action logic; wiki and forum actions do not */
export type EntityActionStateName = Exclude<
  EntityActionName,
  | WikiPageActionName
  | 'FOLLOW'
  | 'CREATE_THREAD'
  | 'SHOW_DELETED_THREADS'
  | 'EDIT_THREAD'
  | 'PIN_THREAD'
  | 'DELETE_THREAD'
  | 'RESTORE_THREAD'
  | 'PROJECT_DISPLAY'
>

export type EntityActionPermissions = {
  canView: boolean
  canEdit: boolean
  /** Whether the user may edit the entity and is certified, which uploads and most edits need */
  canCertifiedUserEdit: boolean
  canDelete: boolean
  canMove: boolean
  canChangePermissions: boolean
  canDownload: boolean
  isEntityOpenData: boolean
}

export type EntityActionStatesInput = {
  entityType: EntityType
  /** An entity view's `viewTypeMask`, which its name in the menu ("File View", "Project View", "View") comes from */
  viewTypeMask?: number
  /** The project area whose menu this is; undefined for an entity's own menu, including a project's */
  area?: EntityArea
  permissions: EntityActionPermissions
  /** Whether the page shows the entity's current version rather than an older one */
  isCurrentVersion: boolean
  isLoggedIn: boolean
  /** Whether the user is in the Access and Compliance Team; undefined until it is known */
  isACT: boolean | undefined
  hasDoi: boolean
  /** A table's `isSearchEnabled` */
  isSearchEnabled: boolean
  /** The entity's restriction level; undefined when its restriction information is unknown */
  restrictionLevel: RestrictionLevel | undefined
  /** Whether an access requirement the user hasn't met keeps them from the entity's data */
  hasUnmetAccessRequirement: boolean
  /** Whether the entity's data file is a link to an external URL */
  isExternalFileHandle: boolean
  /** A container's `hasChildren` */
  hasChildren: boolean
  /** The ID of the project's challenge; null when the project has none, undefined until it is known */
  challengeId: string | null | undefined
  /** How many files in the container the user may add to their download list; undefined until it is known */
  downloadListStats: { fileCount?: number } | undefined
  /** Why the user may not download the file; undefined until it is known */
  actionsRequired: Action[] | undefined
  /** Whether the Synapse grid (working copies) feature is enabled */
  isGridEnabled: boolean
}

export const SHARING_SETTINGS_SUFFIX = ' Sharing Settings'
export const RENAME_PREFIX = 'Rename '
export const EDIT_NAME_AND_DESCRIPTION = 'Edit Name and Description'
export const CREATE_DOI_FOR = 'Create DOI for  '
export const UPDATE_DOI_FOR = 'Update DOI for  '
export const STABLE_VERSION = 'Stable Version'
export const SNAPSHOT = 'Snapshot'
export const ALLOW_ANONYMOUS_DOWNLOAD_TEXT = 'Allow Anonymous Download (ACT)'
export const DISALLOW_ANONYMOUS_DOWNLOAD_TEXT =
  'Disallow Anonymous Download (ACT)'
export const NO_ACCESSIBLE_FILES_IN_FOLDER =
  'This folder has no accessible files'

export const LOG_IN_TO_DOWNLOAD_FILE =
  'You need to log in to download this file.'
export const NO_PERMISSION_TO_DOWNLOAD =
  "You don't have permission to download this file."
export const NO_DOWNLOADABLE_ITEMS_IN_FOLDER =
  'There are no downloadable items in this folder.'
export const LOG_IN_TO_DOWNLOAD_FOLDER =
  'You must be logged in to download folder contents.'
export const DOWNLOAD_ACTION_REQUIRED_GUIDANCE: Record<
  Action['concreteType'],
  string
> = {
  'org.sagebionetworks.repo.model.download.RequestDownload':
    'Request access from an administrator, shown under File Tools ➔ File Sharing Settings.',
  'org.sagebionetworks.repo.model.download.MeetAccessRequirement':
    'This controlled data has additional requirements. Click "Request Access" underneath the SynID and follow the instructions.',
  'org.sagebionetworks.repo.model.download.EnableTwoFa':
    'You must enable two-factor authentication to download this file.',
  'org.sagebionetworks.repo.model.download.AuthenticateWithIdentityProvider':
    'You must sign in with an approved identity provider to download this file.',
}

/** The entity's type as the menu names it; an entity view is named by the types of entity it lists */
export function getEntityTypeDisplayName(
  entityType: EntityType,
  viewTypeMask?: number,
): string {
  if (entityType === EntityType.entityview) {
    if (viewTypeMask === ENTITY_VIEW_TYPE_MASK_FILE) {
      return 'File View'
    }
    if (viewTypeMask === ENTITY_VIEW_TYPE_MASK_PROJECT) {
      return 'Project View'
    }
  }
  return entityTypeToFriendlyName(entityType)
}

/** Whether the menu downloads a container's files: a folder's, or a project's on its Files tab */
export function isContainerOnFilesTab(
  entityType: EntityType,
  area: EntityArea | undefined,
): boolean {
  return (
    entityType === EntityType.folder ||
    (entityType === EntityType.project && area === 'files')
  )
}

/** The actions that upload files to the entity shown */
export type UploadActionName = Extract<
  EntityActionStateName,
  'UPLOAD_NEW_FILE' | 'UPLOAD_FILE'
>

/**
 * The action that uploads to the entity on a tab, or undefined when the user may not upload to it there: a new
 * version of a file, or files into a container whose files the tab lists
 */
export function getUploadActionName(
  entityType: EntityType,
  area: EntityArea | undefined,
  canCertifiedUserEdit: boolean,
): UploadActionName | undefined {
  if (!canCertifiedUserEdit) {
    return undefined
  }
  if (entityType === EntityType.file) {
    return 'UPLOAD_NEW_FILE'
  }
  return isContainerOnFilesTab(entityType, area) ? 'UPLOAD_FILE' : undefined
}

/** Synapse only consults the open-data data type when deciding downloads of these entity types */
const OPEN_DATA_ENTITY_TYPES: ReadonlySet<EntityType> = new Set([
  EntityType.file,
  EntityType.recordset,
  EntityType.table,
  EntityType.dockerrepo,
])

/**
 * SynapseWebClient's rules for which entity actions are shown and enabled, what they say, and why one is disabled.
 * Actions whose inputs are still unknown (see {@link EntityActionStatesInput}) stay hidden, or enabled when only
 * their enabled state depends on them.
 */
export function getEntityActionStates(
  input: EntityActionStatesInput,
): Record<EntityActionStateName, EntityActionState> {
  const {
    entityType,
    viewTypeMask,
    area,
    permissions,
    isCurrentVersion,
    isLoggedIn,
    isACT,
    hasDoi,
    isSearchEnabled,
    restrictionLevel,
    hasUnmetAccessRequirement,
    isExternalFileHandle,
    hasChildren,
    challengeId,
    downloadListStats,
    isGridEnabled,
  } = input
  const {
    canView,
    canEdit,
    canCertifiedUserEdit,
    canDelete,
    canMove,
    canChangePermissions,
    isEntityOpenData,
  } = permissions

  const typeName = getEntityTypeDisplayName(entityType, viewTypeMask)
  const isProject = entityType === EntityType.project
  const isProjectMenu = isProject && area == null
  // A project's area menus (Files, Tables, …) only hold that area's actions
  const isProjectAreaMenu = isProject && area != null
  const isFileEntity = isFileBackedType(entityType)
  const isTable = isTableType(entityType)
  const isDockerRepo = entityType === EntityType.dockerrepo
  const isRefCollection = isEntityRefCollectionViewType(entityType)
  const hasDefiningSql = hasDefiningSqlType(entityType)
  // Submission views have no versions, so they get no version actions
  const isVersionSupported = isVersionableEntityType(entityType)
  // Datasets and collections aren't edited cell by cell: their rows may reference immutable versions
  const isEditCellValuesSupported =
    entityType === EntityType.table || entityType === EntityType.entityview
  const isContainerDownload = isContainerOnFilesTab(entityType, area)
  const uploadActionName = getUploadActionName(
    entityType,
    area,
    canCertifiedUserEdit,
  )
  const canUploadToContainer = uploadActionName === 'UPLOAD_FILE'
  const hasChallengeArea =
    isProject && canEdit && (!area || area === 'challenge')
  const showACTActions = isLoggedIn && !isProjectAreaMenu && isACT === true
  const canEditTableData =
    isTable && canCertifiedUserEdit && isEditCellValuesSupported
  const isFileDownload = isFileEntity && !isExternalFileHandle
  const hasNoAccessibleFiles =
    isContainerDownload &&
    hasChildren &&
    isLoggedIn &&
    downloadListStats != null &&
    !downloadListStats.fileCount

  const state = (
    name: EntityActionStateName,
    visible: boolean,
    text: string = DEFAULT_ENTITY_ACTION_TEXT[name],
  ): EntityActionState => ({ visible, text })

  return {
    VIEW_SHARING_SETTINGS: state(
      'VIEW_SHARING_SETTINGS',
      !isProjectAreaMenu,
      typeName + SHARING_SETTINGS_SUFFIX,
    ),
    SHARE_THIS_PAGE: state('SHARE_THIS_PAGE', !isProjectAreaMenu),
    // Files and projects edit their name with their other metadata
    CHANGE_ENTITY_NAME: state(
      'CHANGE_ENTITY_NAME',
      !isFileEntity && !isProject && !isDockerRepo && canEdit,
      isTable ? EDIT_NAME_AND_DESCRIPTION : RENAME_PREFIX + typeName,
    ),
    EDIT_PROJECT_METADATA: state(
      'EDIT_PROJECT_METADATA',
      isProjectMenu && canEdit,
    ),
    EDIT_FILE_METADATA: state(
      'EDIT_FILE_METADATA',
      isFileEntity && canEdit,
      `Edit ${typeName} Metadata`,
    ),
    CHANGE_STORAGE_LOCATION: state(
      'CHANGE_STORAGE_LOCATION',
      (entityType === EntityType.folder || isProjectMenu) &&
        canCertifiedUserEdit,
      `Change ${typeName} Storage Location`,
    ),
    SUBMIT_TO_CHALLENGE: state(
      'SUBMIT_TO_CHALLENGE',
      isFileEntity || isDockerRepo,
      `Submit ${typeName} to Challenge`,
    ),
    MOVE_ENTITY: state(
      'MOVE_ENTITY',
      !isProject && !isDockerRepo && canMove,
      `Move ${typeName}`,
    ),
    DELETE_ENTITY: state(
      'DELETE_ENTITY',
      !isProjectAreaMenu && canDelete,
      `Delete ${typeName}`,
    ),
    CREATE_LINK: state(
      'CREATE_LINK',
      entityType !== EntityType.link && !isProjectAreaMenu,
      `Save Link to ${typeName}`,
    ),
    UPLOAD_NEW_FILE: state(
      'UPLOAD_NEW_FILE',
      uploadActionName === 'UPLOAD_NEW_FILE',
    ),
    UPLOAD_FILE: state('UPLOAD_FILE', canUploadToContainer),
    CREATE_FOLDER: state('CREATE_FOLDER', canUploadToContainer),
    EDIT_PROVENANCE: state(
      'EDIT_PROVENANCE',
      (isFileEntity || isDockerRepo || isTable) && canCertifiedUserEdit,
      `Edit ${typeName} Provenance`,
    ),
    CREATE_OR_UPDATE_DOI: state(
      'CREATE_OR_UPDATE_DOI',
      canEdit && !isProjectAreaMenu,
      (hasDoi ? UPDATE_DOI_FOR : CREATE_DOI_FOR) + typeName,
    ),
    // The ACT creates access requirements directly, with Manage Access Requirements, rather than imposing a lock.
    // Views and datasets can have access requirements, but they aren't meaningful.
    ADD_CONDITIONS_FOR_USE: state(
      'ADD_CONDITIONS_FOR_USE',
      canChangePermissions &&
        restrictionLevel === RestrictionLevel.OPEN &&
        entityType !== EntityType.entityview &&
        !isRefCollection &&
        !isProject &&
        isACT === false,
    ),
    ADD_EVALUATION_QUEUE: state(
      'ADD_EVALUATION_QUEUE',
      isProject && area === 'challenge' && canEdit,
    ),
    CREATE_CHALLENGE: state(
      'CREATE_CHALLENGE',
      hasChallengeArea && challengeId === null,
    ),
    DELETE_CHALLENGE: state(
      'DELETE_CHALLENGE',
      hasChallengeArea && challengeId != null && area === 'challenge',
    ),
    EDIT_DEFINING_SQL: state(
      'EDIT_DEFINING_SQL',
      hasDefiningSql && canCertifiedUserEdit && isCurrentVersion,
    ),
    VIEW_DEFINING_SQL: state(
      'VIEW_DEFINING_SQL',
      hasDefiningSql && !canCertifiedUserEdit && isCurrentVersion,
    ),
    TOGGLE_FULL_TEXT_SEARCH: state(
      'TOGGLE_FULL_TEXT_SEARCH',
      isTable && canCertifiedUserEdit && entityType !== EntityType.virtualtable,
      `${isSearchEnabled ? 'Disable' : 'Enable'} Full Text Search`,
    ),
    UPLOAD_TABLE_DATA: state(
      'UPLOAD_TABLE_DATA',
      canEditTableData,
      `Upload Data to ${typeName}`,
    ),
    EDIT_TABLE_DATA: state('EDIT_TABLE_DATA', canEditTableData),
    SHOW_TABLE_SCHEMA: state('SHOW_TABLE_SCHEMA', isTable),
    SHOW_VIEW_SCOPE: state(
      'SHOW_VIEW_SCOPE',
      entityType === EntityType.entityview ||
        entityType === EntityType.submissionview,
    ),
    EDIT_ENTITYREF_COLLECTION_ITEMS: state(
      'EDIT_ENTITYREF_COLLECTION_ITEMS',
      isRefCollection && canCertifiedUserEdit && isCurrentVersion,
    ),
    CREATE_TABLE_VERSION: state(
      'CREATE_TABLE_VERSION',
      isTable && isVersionSupported && canEdit,
      entityType === EntityType.dataset ? STABLE_VERSION : SNAPSHOT,
    ),
    CREATE_NEW_GRID: state(
      'CREATE_NEW_GRID',
      (entityType === EntityType.table ||
        entityType === EntityType.entityview ||
        entityType === EntityType.recordset) &&
        canEdit &&
        isGridEnabled,
    ),
    UPLOAD_TABLE: state(
      'UPLOAD_TABLE',
      isProject && area === 'tables' && canCertifiedUserEdit,
    ),
    ADD_TABLE: state(
      'ADD_TABLE',
      isProject && area === 'tables' && canCertifiedUserEdit,
    ),
    ADD_DATASET: state(
      'ADD_DATASET',
      isProject && area === 'datasets' && canCertifiedUserEdit,
    ),
    ADD_DATASET_COLLECTION: state(
      'ADD_DATASET_COLLECTION',
      isProject && area === 'datasets' && canCertifiedUserEdit,
    ),
    CREATE_EXTERNAL_DOCKER_REPO: state(
      'CREATE_EXTERNAL_DOCKER_REPO',
      isProject && area === 'docker' && canCertifiedUserEdit,
    ),
    ADD_DOCKER_COMMIT: state('ADD_DOCKER_COMMIT', isDockerRepo && canEdit),
    SHOW_PROJECT_STATS: state('SHOW_PROJECT_STATS', isProjectMenu && canView),
    SHOW_ANNOTATIONS: state('SHOW_ANNOTATIONS', !isProjectAreaMenu),
    SHOW_VERSION_HISTORY: state('SHOW_VERSION_HISTORY', isVersionSupported),
    APPROVE_USER_ACCESS: state('APPROVE_USER_ACCESS', showACTActions),
    CHANGE_OPEN_DATA: state(
      'CHANGE_OPEN_DATA',
      showACTActions && OPEN_DATA_ENTITY_TYPES.has(entityType),
      isEntityOpenData
        ? DISALLOW_ANONYMOUS_DOWNLOAD_TEXT
        : ALLOW_ANONYMOUS_DOWNLOAD_TEXT,
    ),
    MANAGE_ACCESS_REQUIREMENTS: state(
      'MANAGE_ACCESS_REQUIREMENTS',
      showACTActions,
    ),
    REPORT_VIOLATION: state('REPORT_VIOLATION', !isProject),
    DOWNLOAD_FILE: {
      ...state('DOWNLOAD_FILE', isFileDownload),
      disabled: hasUnmetAccessRequirement,
    },
    OPEN_EXTERNAL_FILE: state(
      'OPEN_EXTERNAL_FILE',
      isFileEntity && isExternalFileHandle,
    ),
    ADD_TO_DOWNLOAD_CART: {
      ...state('ADD_TO_DOWNLOAD_CART', isFileDownload || isContainerDownload),
      disabled: hasNoAccessibleFiles,
      tooltipText: hasNoAccessibleFiles
        ? NO_ACCESSIBLE_FILES_IN_FOLDER
        : undefined,
    },
    SHOW_PROGRAMMATIC_OPTIONS: state(
      'SHOW_PROGRAMMATIC_OPTIONS',
      isFileDownload || isContainerDownload,
    ),
  }
}

export type DownloadMenuConfiguration = MenuConfigurationMap['DOWNLOAD']

/**
 * SynapseWebClient's rules for whether the download menu of a file or of a container on the Files tab is enabled, why
 * it isn't, and whether to explain how to request access to the file
 */
export function getDownloadMenuConfiguration(
  input: Pick<
    EntityActionStatesInput,
    | 'entityType'
    | 'area'
    | 'permissions'
    | 'isLoggedIn'
    | 'hasUnmetAccessRequirement'
    | 'hasChildren'
    | 'actionsRequired'
  >,
): DownloadMenuConfiguration {
  const {
    entityType,
    area,
    permissions: { canDownload },
    isLoggedIn,
    hasUnmetAccessRequirement,
    hasChildren,
    actionsRequired,
  } = input

  if (isFileBackedType(entityType)) {
    return {
      visible: true,
      showFileAccessRequestNotice: hasUnmetAccessRequirement,
      ...getFileDownloadMenuState(
        canDownload,
        isLoggedIn,
        hasUnmetAccessRequirement,
        actionsRequired,
      ),
    }
  }
  if (isContainerOnFilesTab(entityType, area)) {
    if (!hasChildren) {
      return {
        visible: true,
        disabled: true,
        tooltipText: NO_DOWNLOADABLE_ITEMS_IN_FOLDER,
      }
    }
    if (!isLoggedIn) {
      return {
        visible: true,
        disabled: true,
        tooltipText: LOG_IN_TO_DOWNLOAD_FOLDER,
      }
    }
  }
  return { visible: true, disabled: false }
}

function getFileDownloadMenuState(
  canDownload: boolean,
  isLoggedIn: boolean,
  hasUnmetAccessRequirement: boolean,
  actionsRequired: Action[] | undefined,
): Pick<DownloadMenuConfiguration, 'disabled' | 'tooltipText'> {
  if (canDownload) {
    return { disabled: false }
  }
  if (!isLoggedIn) {
    return { disabled: true, tooltipText: LOG_IN_TO_DOWNLOAD_FILE }
  }
  // Files with an unmet access requirement can still be added to the download list (SWC-7923)
  if (hasUnmetAccessRequirement) {
    return { disabled: false }
  }
  const guidance = [
    ...new Set((actionsRequired ?? []).map(action => action.concreteType)),
  ].map(concreteType => DOWNLOAD_ACTION_REQUIRED_GUIDANCE[concreteType])
  return {
    disabled: true,
    tooltipText: [NO_PERMISSION_TO_DOWNLOAD, ...guidance].join('\n\n'),
  }
}

export const RENAME_DRAFT_DATASET_ONLY_ERROR =
  'Can only change the name of the draft dataset.'
export const EDIT_FILE_METADATA_CURRENT_VERSION_ONLY_ERROR =
  'Can only edit the metadata of the most recent file version.'
export const EDIT_PROVENANCE_CURRENT_VERSION_ONLY_ERROR =
  'Can only edit the provenance of the most recent version.'
export const CREATE_TABLE_VERSION_CURRENT_VERSION_ONLY_ERROR =
  'Can only create a new version from the current table, not an old version.'
export const UPLOAD_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR =
  'Can only upload data to the most recent table/view version.'

export type StaleVersionCheckInput = {
  entityType: EntityType
  /** Whether the page shows the entity's current version rather than an older one */
  isCurrentVersion: boolean
  /** The entity's `isLatestVersion`; undefined for entities without versions */
  isLatestVersion: boolean | undefined
}

/**
 * The error to show, instead of acting, when an action that only applies to an entity's newest version is chosen on
 * an older one; undefined when the action may go ahead
 */
export function getStaleVersionErrorMessage(
  action: EntityActionStateName,
  input: StaleVersionCheckInput,
): string | undefined {
  const { entityType, isCurrentVersion, isLatestVersion } = input
  const unlessCurrent = (message: string) =>
    isCurrentVersion ? undefined : message
  switch (action) {
    case 'CHANGE_ENTITY_NAME':
      if (isLatestVersion === false) {
        return entityType === EntityType.dataset
          ? RENAME_DRAFT_DATASET_ONLY_ERROR
          : `Can only change the name of the most recent ${entityType} version.`
      }
      return undefined
    case 'EDIT_FILE_METADATA':
      return unlessCurrent(EDIT_FILE_METADATA_CURRENT_VERSION_ONLY_ERROR)
    case 'EDIT_PROVENANCE':
      return unlessCurrent(EDIT_PROVENANCE_CURRENT_VERSION_ONLY_ERROR)
    case 'CREATE_TABLE_VERSION':
      return unlessCurrent(CREATE_TABLE_VERSION_CURRENT_VERSION_ONLY_ERROR)
    case 'UPLOAD_TABLE_DATA':
      return unlessCurrent(UPLOAD_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR)
    default:
      return undefined
  }
}

/** What the page knows about the entity and user, from which the rules' input is worked out */
export type EntityActionStatesFacts = {
  /** Undefined until the entity bundle loads */
  bundle: EntityBundle | undefined
  area: EntityArea | undefined
  isCurrentVersion: boolean
  isLoggedIn: boolean
  /** The signed-in user's bundle; undefined while it loads, if it failed, or for an anonymous user */
  userBundle: Pick<UserBundle, 'isACTMember'> | undefined
  isUserBundleError: boolean
  /** The project's challenge, once found */
  challenge: { id?: string } | undefined
  /** Why the project's challenge could not be loaded; a 404 means the project has none */
  challengeError: { status?: number } | null | undefined
  /** The bundle's restriction information, or else the one fetched separately; undefined until known */
  restrictionInformation: RestrictionInformationResponse | undefined
  /** The file's data file handle (see {@link getDataFileHandle}) */
  dataFileHandle: FileHandle | undefined
  downloadListStats: { fileCount?: number } | undefined
  actionsRequired: Action[] | undefined
  isGridEnabled: boolean
}

/** The data file handle of a file entity, from its bundle; undefined for other entities */
export function getDataFileHandle(
  bundle: EntityBundle | undefined,
): FileHandle | undefined {
  const entity = bundle?.entity
  if (!entity || !isFileEntityModel(entity)) {
    return undefined
  }
  return bundle.fileHandles?.find(fh => fh.id === entity.dataFileHandleId)
}

/**
 * Whether the user is in the ACT: an anonymous user isn't, and a signed-in user's membership is unknown (undefined)
 * until their bundle loads; if it fails to load, they are treated as not in the ACT
 */
function getIsACT(
  facts: Pick<
    EntityActionStatesFacts,
    'isLoggedIn' | 'userBundle' | 'isUserBundleError'
  >,
): boolean | undefined {
  const { isLoggedIn, userBundle, isUserBundleError } = facts
  if (userBundle) {
    return Boolean(userBundle.isACTMember)
  }
  return isLoggedIn && !isUserBundleError ? undefined : false
}

/** The project's challenge ID: null when it has none (a 404), undefined while unknown or after another error */
function getChallengeId(
  facts: Pick<EntityActionStatesFacts, 'challenge' | 'challengeError'>,
): string | null | undefined {
  const { challenge, challengeError } = facts
  if (challenge) {
    return challenge.id
  }
  return challengeError?.status === 404 ? null : undefined
}

/** The input of {@link getEntityActionStates}; undefined until the entity's bundle loads */
export function getEntityActionStatesInput(
  facts: EntityActionStatesFacts,
): EntityActionStatesInput | undefined {
  const {
    bundle,
    area,
    isCurrentVersion,
    isLoggedIn,
    restrictionInformation,
    dataFileHandle,
    downloadListStats,
    actionsRequired,
    isGridEnabled,
  } = facts
  if (!bundle?.entity || !bundle.entityType || !bundle.permissions) {
    return undefined
  }
  const { entity } = bundle
  return {
    entityType: bundle.entityType,
    viewTypeMask: isEntityView(entity) ? entity.viewTypeMask : undefined,
    area,
    permissions: bundle.permissions,
    isCurrentVersion,
    isLoggedIn,
    isACT: getIsACT(facts),
    hasDoi: bundle.doiAssociation != null,
    isSearchEnabled: isTableModel(entity) && Boolean(entity.isSearchEnabled),
    restrictionLevel: restrictionInformation?.restrictionLevel,
    hasUnmetAccessRequirement: Boolean(
      restrictionInformation?.hasUnmetAccessRequirement,
    ),
    isExternalFileHandle:
      dataFileHandle != null && isExternalFileHandleModel(dataFileHandle),
    hasChildren: Boolean(bundle.hasChildren),
    challengeId: getChallengeId(facts),
    downloadListStats,
    actionsRequired,
    isGridEnabled,
  }
}

/** Whether the entity's wiki actions show: a project's belong to its Wiki area, and a link shows its target's wiki */
export function isEntityWikiShown(
  entityType: EntityType,
  area: EntityArea | undefined,
): boolean {
  return entityType === EntityType.project
    ? area === 'wiki'
    : entityType !== EntityType.link
}
