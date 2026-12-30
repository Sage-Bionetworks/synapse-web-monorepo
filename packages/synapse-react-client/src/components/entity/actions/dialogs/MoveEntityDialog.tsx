import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useUpdateCurrentEntity } from '@/synapse-queries/entity/useEntity'
import { isTableType } from '@/utils/functions/EntityTypeUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Entity, Reference } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'

export const MOVE_BUTTON_TEXT = 'Move'
export const getMoveEntityTitle = (entityTypeName: string) =>
  `Move ${entityTypeName}`
export const getMoveEntityHelp = (entityTypeName: string) =>
  `Search or Browse Synapse to find a destination to move this ${entityTypeName}`
export const getMoveEntityPrompt = (entity: Entity) =>
  `Find a destination to move ${entity.name} (${entity.id})`
export const getEntityMovedMessage = (entityId: string) =>
  `${entityId} successfully moved`

const CONTAINER_TYPES = [EntityType.project, EntityType.folder]
const PROJECT_TYPES = [EntityType.project]

export type MoveEntityDialogProps = {
  open: boolean
  onClose: () => void
  /** The entity to move, in any version; the move always saves its current version */
  entity: Entity
  entityType: EntityType
  /** The entity's type as the menu names it */
  entityTypeName: string
  /** The project the entity is in, where the finder opens */
  projectId?: string
  onEntityUpdated?: (entityId: string) => void
}

/**
 * Asks for a new parent for an entity and moves it there. Tables and views only live directly in projects; anything
 * else moves to a project or folder, starting from its current parent.
 */
export default function MoveEntityDialog(props: MoveEntityDialogProps) {
  const {
    open,
    onClose,
    entity,
    entityType,
    entityTypeName,
    projectId,
    onEntityUpdated,
  } = props
  const isTable = isTableType(entityType)

  const configuration = useMemo(
    () => ({
      selectMultiple: false,
      versionSelection: VersionSelectionType.DISALLOWED,
      treeOnly: true,
      ...(isTable
        ? {
            initialScope: FinderScope.ALL_PROJECTS,
            initialContainer: null,
            visibleTypesInTree: PROJECT_TYPES,
            selectableTypes: PROJECT_TYPES,
          }
        : {
            initialScope: FinderScope.CURRENT_PROJECT,
            projectId,
            initialContainer: entity.parentId ?? null,
            visibleTypesInTree: CONTAINER_TYPES,
            selectableTypes: CONTAINER_TYPES,
          }),
    }),
    [isTable, projectId, entity.parentId],
  )

  const { mutate: updateCurrentEntity, isPending } =
    useUpdateCurrentEntity<Entity>({
      onSuccess: ({ updatedEntity }) => {
        onClose()
        onEntityUpdated?.(updatedEntity.id!)
        displayToast(getEntityMovedMessage(updatedEntity.id!), 'success')
      },
      onError: error => displayToast(error.reason, 'danger'),
    })

  const move = (selected: Reference[]) => {
    const destination = selected[0]
    if (destination) {
      updateCurrentEntity({
        entityId: entity.id!,
        change: current => ({ ...current, parentId: destination.targetId }),
      })
    }
  }

  return (
    <EntityFinderModal
      show={open}
      configuration={configuration}
      title={getMoveEntityTitle(entityTypeName)}
      titleHelpPopoverProps={{
        markdownText: getMoveEntityHelp(entityTypeName),
      }}
      promptCopy={getMoveEntityPrompt(entity)}
      confirmButtonCopy={MOVE_BUTTON_TEXT}
      confirmButtonProps={{ loading: isPending }}
      onConfirm={move}
      onCancel={onClose}
    />
  )
}
