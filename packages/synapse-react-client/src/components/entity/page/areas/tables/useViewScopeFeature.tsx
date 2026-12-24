import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import EntityViewScopeEditorModal from '@/components/EntityViewScopeEditor/EntityViewScopeEditorModal'
import SubmissionViewScopeEditorModal from '@/components/SubmissionViewScopeEditor/SubmissionViewScopeEditorModal'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityView, SubmissionView } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { ReadyEntityPageTarget } from '../EntityAreaProps'
import { getTableTypeName } from './tableEntityState'
import { TablePanelFeature } from './TablePanelFeature'
import ViewScopePanel from './ViewScopePanel'

export function getViewScopeActionText(
  isScopeShown: boolean,
  tableTypeName: string,
): string {
  return `${isScopeShown ? 'Hide' : 'Show'} Scope of ${tableTypeName}`
}

/** A view's scope, shown and hidden with SHOW_VIEW_SCOPE, which its editors may change with Edit Scope */
export function useViewScopeFeature(
  target: ReadyEntityPageTarget,
): TablePanelFeature {
  const { bundle, isCurrentVersion, project } = target
  const { entity, entityType, permissions } = bundle
  const entityId = entity.id!
  const host = useEntityPageActionHost(project.id)
  const [isScopeShown, setIsScopeShown] = useState(false)
  const [isEditorOpen, setIsEditorOpen] = useState(false)

  if (
    entityType !== EntityType.entityview &&
    entityType !== EntityType.submissionview
  ) {
    return { hostActions: {} }
  }

  const toggleScope = () => setIsScopeShown(shown => !shown)
  const closeEditor = () => setIsEditorOpen(false)
  const onScopeUpdated = () => {
    closeEditor()
    host.onEntityUpdated?.(entityId)
  }
  const ScopeEditorModal =
    entityType === EntityType.submissionview
      ? SubmissionViewScopeEditorModal
      : EntityViewScopeEditorModal

  return {
    hostActions: {
      SHOW_VIEW_SCOPE: {
        text: getViewScopeActionText(isScopeShown, getTableTypeName(entity)),
        onClick: toggleScope,
      },
    },
    panel: isScopeShown && (
      <ViewScopePanel
        entityType={entityType}
        scopeIds={(entity as EntityView | SubmissionView).scopeIds ?? []}
        // The scope belongs to the current version; older versions keep the scope they were made with
        canEdit={permissions.canCertifiedUserEdit && isCurrentVersion}
        onEditScope={() => setIsEditorOpen(true)}
        onClose={toggleScope}
      />
    ),
    // Mounted while open, so each opening starts from the view's saved scope
    dialogs: isEditorOpen && (
      <ScopeEditorModal
        open
        entityId={entityId}
        onUpdate={onScopeUpdated}
        onCancel={closeEditor}
      />
    ),
  }
}
