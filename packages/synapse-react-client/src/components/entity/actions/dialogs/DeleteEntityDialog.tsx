import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import EntityTypeIcon from '@/components/EntityIcon'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useDeleteEntity } from '@/synapse-queries/entity/useEntity'
import { Typography } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'

export const CONFIRM_DELETE_ENTITY_TITLE = 'Confirm Deletion'
export const DELETE_ENTITY_BUTTON_TEXT = 'Delete'
export const DELETE_ENTITY_FAILED_PREFIX = 'Deletion failed. '
export const getEntityDeletedMessage = (entityTypeName: string) =>
  `The ${entityTypeName} was successfully deleted.`
export const getContainerDeleteExplanation = (entityTypeName: string) =>
  ` Everything contained within the ${entityTypeName} will also be deleted.`

export type DeleteEntityDialogProps = {
  open: boolean
  onClose: () => void
  entityId: string
  entityName: string
  entityType: EntityType
  /** The entity's type as the menu names it */
  entityTypeName: string
  /** Called once the entity is deleted; the caller leaves its page */
  onDeleted: () => void
}

/**
 * Confirms, then deletes, an entity (and, for a project or folder, everything in it), moving it to the user's trash
 * can.
 */
export default function DeleteEntityDialog(props: DeleteEntityDialogProps) {
  const {
    open,
    onClose,
    entityId,
    entityName,
    entityType,
    entityTypeName,
    onDeleted,
  } = props
  const isContainer =
    entityType === EntityType.folder || entityType === EntityType.project

  const { mutate: deleteEntity, isPending } = useDeleteEntity({
    onSuccess: () => {
      onClose()
      displayToast(getEntityDeletedMessage(entityTypeName), 'info')
      onDeleted()
    },
    onError: error => {
      onClose()
      displayToast(DELETE_ENTITY_FAILED_PREFIX + error.reason, 'danger')
    },
  })

  return (
    <ConfirmationDialog
      open={open}
      title={CONFIRM_DELETE_ENTITY_TITLE}
      hasCloseButton={false}
      onCancel={onClose}
      onConfirm={() => deleteEntity(entityId)}
      cancelButtonProps={{ disabled: isPending }}
      confirmButtonProps={{
        children: DELETE_ENTITY_BUTTON_TEXT,
        color: 'error',
        loading: isPending,
      }}
      content={
        <Typography variant="body1">
          Are you sure you want to delete {entityTypeName}{' '}
          <EntityTypeIcon type={entityType} includeTooltip={false} />
          <strong>{entityName}</strong>?
          {isContainer && getContainerDeleteExplanation(entityTypeName)}
        </Typography>
      }
    />
  )
}
