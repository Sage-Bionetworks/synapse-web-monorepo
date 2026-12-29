import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import DatasetItemsEditor from '@/components/SynapseTable/datasets/DatasetItemsEditor'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import { isEntityRefCollectionViewType } from '@/utils/functions/EntityTypeUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityRefCollectionView } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { ReadyEntityPageTarget } from '../EntityAreaProps'
import DatasetVersionAlert from './DatasetVersionAlert'
import { TablePanelFeature } from './TablePanelFeature'
import { TableHeaderControls } from './useTableHeaderControls'
import { SHOW_SCHEMA_TEXT } from './useTableSchemaFeature'

export const DATASET_SAVED_TITLE = 'Dataset Saved'
export const DATASET_SAVED_MESSAGE =
  'Edit the Draft Dataset Schema to add additional annotation columns to this dataset, or publish a stable version of the Dataset'
export const DATASET_SAVED_CREATE_STABLE_VERSION = 'Create Stable Version'

/**
 * A dataset's or dataset collection's items, edited in place of its query with EDIT_ENTITYREF_COLLECTION_ITEMS, and
 * its version alert, which toggles the header's version history. An editor opening an empty draft dataset is shown its
 * items editor straight away. The toast after a save runs the header's menu actions.
 */
export function useDatasetItemsFeature(
  target: ReadyEntityPageTarget,
  header: Pick<
    TableHeaderControls,
    'requestAction' | 'isVersionHistoryShown' | 'toggleVersionHistory'
  >,
): TablePanelFeature {
  const { bundle, versionNumber, isCurrentVersion, project } = target
  const { entity, entityType, permissions } = bundle
  const entityId = entity.id!
  const isRefCollection = isEntityRefCollectionViewType(entityType)
  const host = useEntityPageActionHost(project.id)
  const { setIsEditing } = useGlobalIsEditingContext()
  const { requestAction, isVersionHistoryShown, toggleVersionHistory } = header

  const [isEditorOpen, setIsEditorOpen] = useState(
    // Most often a dataset just created: its items are what its editor adds first
    () =>
      entityType === EntityType.dataset &&
      permissions.canCertifiedUserEdit &&
      isCurrentVersion &&
      !(entity as EntityRefCollectionView).items?.length,
  )
  if (!isRefCollection) {
    return { hostActions: {} }
  }

  const onSave = () => {
    displayToast(DATASET_SAVED_MESSAGE, 'success', {
      title: DATASET_SAVED_TITLE,
      secondaryButtonConfig: {
        text: SHOW_SCHEMA_TEXT,
        onClick: () => requestAction('SHOW_TABLE_SCHEMA'),
      },
      primaryButtonConfig: {
        text: DATASET_SAVED_CREATE_STABLE_VERSION,
        onClick: () => requestAction('CREATE_TABLE_VERSION'),
      },
    })
    setIsEditing(false)
    setIsEditorOpen(false)
    host.onEntityUpdated?.(entityId)
  }

  return {
    hostActions: {
      EDIT_ENTITYREF_COLLECTION_ITEMS: isEditorOpen
        ? { visible: false }
        : { onClick: () => setIsEditorOpen(true) },
    },
    alert: (
      <DatasetVersionAlert
        bundle={bundle}
        versionNumber={versionNumber}
        isVersionHistoryShown={isVersionHistoryShown}
        onToggleVersionHistory={toggleVersionHistory}
      />
    ),
    panel: isEditorOpen && (
      <DatasetItemsEditor
        entityId={entityId}
        onSave={onSave}
        onClose={() => setIsEditorOpen(false)}
        onUnsavedChangesChange={setIsEditing}
      />
    ),
    replacesQuery: isEditorOpen,
  }
}
