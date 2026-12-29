import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateEntity } from '@/synapse-queries/entity/useEntity'
import {
  EntityType,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  Entity,
  Link,
  LINK_CONCRETE_TYPE_VALUE,
  Reference,
} from '@sage-bionetworks/synapse-types'
import { useNavigate } from 'react-router'
import { getLinkContainerPath } from '../entityActionPaths'

export const CREATE_LINK_BUTTON_TEXT = 'Create Link'
export const CREATE_LINK_HELP =
  'Search or Browse to find a Project or Folder that you have access to, and place a symbolic link for easy access'
export const LINK_SAVED_MESSAGE = 'Link saved.'
export const VIEW_LINK_CONTAINER_BUTTON_TEXT = 'View link container'
export const ERROR_CANT_LINK_HERE =
  'Sorry, you cannot move this item to the requested spot.'
export const ERROR_NOT_FOUND =
  'Sorry, the requested object was not found or no longer exists.'
export const ERROR_NOT_AUTHORIZED =
  'Sorry, you are not authorized to modify the requested entity.'
export const getCreateLinkTitle = (entityTypeName: string) =>
  `Create Link to ${entityTypeName}`
export const getCreateLinkPrompt = (entity: Entity) =>
  `Find a destination and place a link to ${entity.name} (${entity.id})`

const FINDER_CONFIGURATION = {
  selectMultiple: false,
  initialScope: FinderScope.ALL_PROJECTS,
  initialContainer: null,
  selectableTypes: [EntityType.project, EntityType.folder],
  versionSelection: VersionSelectionType.DISALLOWED,
  treeOnly: true,
}

function getCreateLinkErrorMessage(error: SynapseClientError): string {
  switch (error.status) {
    case 400:
      return ERROR_CANT_LINK_HERE
    case 401:
      return ERROR_NOT_AUTHORIZED
    case 404:
      return ERROR_NOT_FOUND
    default:
      return error.reason
  }
}

export type CreateLinkDialogProps = {
  open: boolean
  onClose: () => void
  /** The entity to link to; the link always targets its latest version */
  entity: Entity
  /** The entity's type as the menu names it */
  entityTypeName: string
}

/**
 * Asks for a project or folder and saves a link to an entity there, named like the entity; the success toast links to
 * the chosen container.
 */
export default function CreateLinkDialog(props: CreateLinkDialogProps) {
  const { open, onClose, entity, entityTypeName } = props
  const navigate = useNavigate()
  const { mutate: createEntity, isPending } = useCreateEntity()

  const createLink = (selected: Reference[]) => {
    const container = selected[0]
    if (!container) {
      return
    }
    const link: Link = {
      concreteType: LINK_CONCRETE_TYPE_VALUE,
      parentId: container.targetId,
      name: entity.name,
      linksTo: { targetId: entity.id! },
      linksToClassName: entity.concreteType,
    }
    createEntity(link, {
      onSuccess: () => {
        onClose()
        displayToast(LINK_SAVED_MESSAGE, 'success', {
          primaryButtonConfig: {
            text: VIEW_LINK_CONTAINER_BUTTON_TEXT,
            onClick: () =>
              void navigate(getLinkContainerPath(container.targetId)),
          },
        })
      },
      onError: error =>
        displayToast(getCreateLinkErrorMessage(error), 'danger'),
    })
  }

  return (
    <EntityFinderModal
      show={open}
      configuration={FINDER_CONFIGURATION}
      title={getCreateLinkTitle(entityTypeName)}
      titleHelpPopoverProps={{ markdownText: CREATE_LINK_HELP }}
      promptCopy={getCreateLinkPrompt(entity)}
      confirmButtonCopy={CREATE_LINK_BUTTON_TEXT}
      confirmButtonProps={{ loading: isPending }}
      onConfirm={createLink}
      onCancel={onClose}
    />
  )
}
