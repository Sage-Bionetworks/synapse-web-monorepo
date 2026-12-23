import ImposeRestrictionDialog from '@/components/AccessRequirement/ImposeRestrictionDialog/ImposeRestrictionDialog'
import ApproveUserAccessDialog from '@/components/ApproveUserAccess/ApproveUserAccessDialog'
import CreateTableViewWizard from '@/components/CreateTableViewWizard/CreateTableViewWizard'
import { CreateOrUpdateDoiModal } from '@/components/doi/CreateOrUpdateDoiModal'
import EntityAclEditorModal from '@/components/EntityAclEditor/EntityAclEditorModal'
import { EntityModal } from '@/components/entity/metadata/EntityModal'
import { EntityUploadModal } from '@/components/EntityUpload/EntityUploadModal'
import ProvenanceEditorDialog from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import ShareThisPage from '@/components/ShareThisPage/ShareThisPage'
import { SqlDefinedTableEditorModal } from '@/components/SqlDefinedTableEditor/SqlDefinedTableEditorModal'
import StorageLocationEditorDialog from '@/components/StorageLocationEditor/StorageLocationEditorDialog'
import CreateTableFromCsvDialog from '@/components/table/CsvPreview/CreateTableFromCsvDialog'
import UpdateTableWithCsvDialog from '@/components/table/CsvPreview/UpdateTableWithCsvDialog'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { SHORT_IO_PUBLIC_API_KEY } from '@/utils/SynapseConstants'
import { isFileEntity } from '@/utils/types/IsType'
import { DoiObjectType, EntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  FileHandle,
  MaterializedView,
  Project,
} from '@sage-bionetworks/synapse-types'
import { useNavigate } from 'react-router'
import CreateChallengeDialog from './challenge/CreateChallengeDialog'
import DeleteChallengeDialog from './challenge/DeleteChallengeDialog'
import SubmitToChallengeDialog from './challenge/SubmitToChallengeDialog'
import AddDockerCommitDialog from './dialogs/AddDockerCommitDialog'
import AddExternalDockerRepoDialog from './dialogs/AddExternalDockerRepoDialog'
import ChangeOpenDataDialog from './dialogs/ChangeOpenDataDialog'
import CreateDatasetDialog from './dialogs/CreateDatasetDialog'
import CreateFolderDialog from './dialogs/CreateFolderDialog'
import CreateLinkDialog from './dialogs/CreateLinkDialog'
import CreateTableVersionDialog from './dialogs/CreateTableVersionDialog'
import DeleteEntityDialog from './dialogs/DeleteEntityDialog'
import EditFileMetadataDialog from './dialogs/EditFileMetadataDialog'
import EditProjectMetadataDialog from './dialogs/EditProjectMetadataDialog'
import MoveEntityDialog from './dialogs/MoveEntityDialog'
import ProjectStatisticsDialog from './dialogs/ProjectStatisticsDialog'
import RenameEntityDialog from './dialogs/RenameEntityDialog'
import ViewDefiningSqlDialog from './dialogs/ViewDefiningSqlDialog'
import { EntityActionHost } from './EntityActionHost'
import { EntityActionName } from './entityActionNames'
import { getDeleteRedirectPath, getSnapshotPath } from './entityActionPaths'

/** The actions that open a dialog */
export const ENTITY_ACTION_DIALOG_NAMES = [
  'VIEW_SHARING_SETTINGS',
  'SHARE_THIS_PAGE',
  'CHANGE_ENTITY_NAME',
  'EDIT_PROJECT_METADATA',
  'EDIT_FILE_METADATA',
  'CHANGE_STORAGE_LOCATION',
  'SUBMIT_TO_CHALLENGE',
  'MOVE_ENTITY',
  'DELETE_ENTITY',
  'CREATE_LINK',
  'UPLOAD_NEW_FILE',
  'UPLOAD_FILE',
  'CREATE_FOLDER',
  'EDIT_PROVENANCE',
  'CREATE_OR_UPDATE_DOI',
  'ADD_CONDITIONS_FOR_USE',
  'CREATE_CHALLENGE',
  'DELETE_CHALLENGE',
  'EDIT_DEFINING_SQL',
  'VIEW_DEFINING_SQL',
  'UPLOAD_TABLE_DATA',
  'CREATE_TABLE_VERSION',
  'UPLOAD_TABLE',
  'ADD_TABLE',
  'ADD_DATASET',
  'ADD_DATASET_COLLECTION',
  'CREATE_EXTERNAL_DOCKER_REPO',
  'ADD_DOCKER_COMMIT',
  'SHOW_PROJECT_STATS',
  'SHOW_ANNOTATIONS',
  'APPROVE_USER_ACCESS',
  'CHANGE_OPEN_DATA',
] as const satisfies readonly EntityActionName[]

export type EntityActionDialogName = (typeof ENTITY_ACTION_DIALOG_NAMES)[number]

export type EntityActionDialogsProps = {
  /** The dialog to show; it is mounted only while open, so each opening starts afresh */
  openDialog: EntityActionDialogName | undefined
  onClose: () => void
  /** The entity at the version being shown */
  bundle: EntityBundle
  /** The version being shown; undefined for the current version */
  versionNumber?: number
  /** The entity's type as the menu names it */
  entityTypeName: string
  /** The project's challenge, which Delete Challenge deletes */
  challengeId?: string | null
  /** The file's data file handle, which Edit File Metadata edits */
  dataFileHandle?: FileHandle
  host: EntityActionHost
}

/** The dialog that an entity action opened */
export default function EntityActionDialogs(props: EntityActionDialogsProps) {
  const {
    openDialog,
    onClose,
    bundle,
    versionNumber,
    entityTypeName,
    challengeId,
    dataFileHandle,
    host,
  } = props
  const navigate = useNavigate()
  const { entity, entityType, permissions } = bundle
  const entityId = entity.id!
  // The path starts at the root, so its second entry is the project
  const projectId = bundle.path.path[1]?.id
  const onEntityUpdated = (id: string) => host.onEntityUpdated?.(id)
  const closeAndUpdate = () => {
    onClose()
    onEntityUpdated(entityId)
  }

  switch (openDialog) {
    case undefined:
      return null
    case 'VIEW_SHARING_SETTINGS':
      return (
        <EntityAclEditorModal
          open
          entityId={entityId}
          onClose={onClose}
          onUpdateSuccess={() => onEntityUpdated(entityId)}
        />
      )
    case 'SHARE_THIS_PAGE':
      return (
        <ShareThisPage
          open
          shortIoPublicApiKey={SHORT_IO_PUBLIC_API_KEY}
          renderAs="icon"
          onClose={onClose}
        />
      )
    case 'CHANGE_ENTITY_NAME':
      return (
        <RenameEntityDialog
          open
          onClose={onClose}
          entity={entity}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'EDIT_PROJECT_METADATA':
      return (
        <EditProjectMetadataDialog
          open
          onClose={onClose}
          project={entity as Project}
          canChangeSettings={permissions.canChangeSettings ?? false}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'EDIT_FILE_METADATA':
      return (
        isFileEntity(entity) &&
        dataFileHandle && (
          <EditFileMetadataDialog
            open
            onClose={onClose}
            fileEntity={entity}
            fileHandle={dataFileHandle}
            onEntityUpdated={onEntityUpdated}
          />
        )
      )
    case 'CHANGE_STORAGE_LOCATION':
      return (
        <StorageLocationEditorDialog
          open
          onClose={onClose}
          entityId={entityId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'SUBMIT_TO_CHALLENGE':
      return <SubmitToChallengeDialog open onClose={onClose} entity={entity} />
    case 'MOVE_ENTITY':
      return (
        <MoveEntityDialog
          open
          onClose={onClose}
          entity={entity}
          entityType={entityType}
          entityTypeName={entityTypeName}
          projectId={projectId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'DELETE_ENTITY':
      return (
        <DeleteEntityDialog
          open
          onClose={onClose}
          entityId={entityId}
          entityName={entity.name}
          entityType={entityType}
          entityTypeName={entityTypeName}
          onDeleted={() =>
            void navigate(
              getDeleteRedirectPath({ entityType, parentId: entity.parentId }),
            )
          }
        />
      )
    case 'CREATE_LINK':
      return (
        <CreateLinkDialog
          open
          onClose={onClose}
          entity={entity}
          entityTypeName={entityTypeName}
        />
      )
    case 'UPLOAD_NEW_FILE':
    case 'UPLOAD_FILE':
      return (
        <EntityUploadModal open entityId={entityId} onClose={closeAndUpdate} />
      )
    case 'CREATE_FOLDER':
      return (
        <CreateFolderDialog
          open
          onClose={onClose}
          parentId={entityId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'EDIT_PROVENANCE':
      return (
        <ProvenanceEditorDialog
          open
          onClose={onClose}
          entityId={entityId}
          versionNumber={versionNumber}
          projectId={projectId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'CREATE_OR_UPDATE_DOI':
      return (
        <CreateOrUpdateDoiModal
          open
          onClose={onClose}
          objectType={DoiObjectType.ENTITY}
          objectId={entityId}
          defaultVersionNumber={getVersionIfNotLatest(bundle)}
        />
      )
    case 'ADD_CONDITIONS_FOR_USE':
      return (
        <ImposeRestrictionDialog
          open
          entityId={entityId}
          onClose={onClose}
          onSuccess={() => onEntityUpdated(entityId)}
        />
      )
    case 'CREATE_CHALLENGE':
      return (
        <CreateChallengeDialog open onClose={onClose} projectId={entityId} />
      )
    case 'DELETE_CHALLENGE':
      return (
        challengeId && (
          <DeleteChallengeDialog
            open
            onClose={onClose}
            projectId={entityId}
            challengeId={challengeId}
            onEntityUpdated={onEntityUpdated}
          />
        )
      )
    case 'EDIT_DEFINING_SQL':
      return (
        <SqlDefinedTableEditorModal
          open
          entityId={entityId}
          onUpdate={closeAndUpdate}
          onCancel={onClose}
        />
      )
    case 'VIEW_DEFINING_SQL':
      return (
        <ViewDefiningSqlDialog
          open
          onClose={onClose}
          definingSQL={(entity as MaterializedView).definingSQL}
        />
      )
    case 'UPLOAD_TABLE_DATA':
      return (
        <UpdateTableWithCsvDialog
          open
          onClose={onClose}
          tableId={entityId}
          onSuccess={closeAndUpdate}
        />
      )
    case 'CREATE_TABLE_VERSION':
      return (
        <CreateTableVersionDialog
          open
          onClose={onClose}
          entity={entity}
          onVersionCreated={version =>
            void navigate(getSnapshotPath(entityId, entityType, version))
          }
        />
      )
    case 'UPLOAD_TABLE':
      return (
        <CreateTableFromCsvDialog
          open
          onClose={onClose}
          parentId={entityId}
          onSuccess={closeAndUpdate}
        />
      )
    case 'ADD_TABLE':
      return (
        <CreateTableViewWizard
          open
          parentId={entityId}
          onCancel={onClose}
          onComplete={newEntityId => {
            onClose()
            void navigate(getSynapsePlacePath({ entityId: newEntityId }))
          }}
        />
      )
    case 'ADD_DATASET':
    case 'ADD_DATASET_COLLECTION':
      return (
        <CreateDatasetDialog
          open
          onClose={onClose}
          parentId={entityId}
          type={
            openDialog === 'ADD_DATASET'
              ? EntityType.dataset
              : EntityType.datasetcollection
          }
        />
      )
    case 'CREATE_EXTERNAL_DOCKER_REPO':
      return (
        <AddExternalDockerRepoDialog
          open
          onClose={onClose}
          projectId={entityId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'ADD_DOCKER_COMMIT':
      return (
        <AddDockerCommitDialog
          open
          onClose={onClose}
          entityId={entityId}
          onEntityUpdated={onEntityUpdated}
        />
      )
    case 'SHOW_PROJECT_STATS':
      return (
        <ProjectStatisticsDialog open onClose={onClose} projectId={entityId} />
      )
    case 'SHOW_ANNOTATIONS':
      return (
        <EntityModal
          show
          entityId={entityId}
          versionNumber={versionNumber}
          initialTab="ANNOTATIONS"
          onClose={onClose}
        />
      )
    case 'APPROVE_USER_ACCESS':
      return (
        <ApproveUserAccessDialog
          open
          onClose={onClose}
          entityId={entityId}
          entityName={entity.name}
        />
      )
    case 'CHANGE_OPEN_DATA':
      return (
        <ChangeOpenDataDialog
          open
          onClose={onClose}
          entityId={entityId}
          entityName={entity.name}
          entityTypeName={entityTypeName}
          isEntityOpenData={permissions.isEntityOpenData ?? false}
          onEntityUpdated={onEntityUpdated}
        />
      )
  }
}

/** A DOI is minted for the version shown when it isn't the latest one, and otherwise for the entity */
function getVersionIfNotLatest(bundle: EntityBundle): number | undefined {
  const { entity } = bundle
  return isVersionableEntity(entity) && entity.isLatestVersion === false
    ? entity.versionNumber
    : undefined
}
