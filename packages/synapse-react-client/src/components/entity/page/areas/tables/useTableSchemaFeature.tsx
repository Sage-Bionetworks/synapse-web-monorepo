import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import TableColumnSchemaEditor from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditor'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import { hasDefiningSqlType } from '@/utils/functions/EntityTypeUtils'
import { useCallback, useState } from 'react'
import { getTableTypeName } from './tableEntityState'
import { TablePanelFeature } from './TablePanelFeature'
import TableSchemaPanel, { HIDE_SCHEMA_TEXT } from './TableSchemaPanel'

export const SHOW_SCHEMA_TEXT = 'Show Schema'
export const SCHEMA_UPDATED_TITLE = 'Schema Updated'
export const DISCARD_SCHEMA_CHANGES_TITLE = 'Discard Changes?'
export const DISCARD_SCHEMA_CHANGES_MESSAGE =
  'Any unsaved changes will be lost. Are you sure you want to close the column editor?'

export function getSchemaUpdatedMessage(tableTypeName: string): string {
  return `You made changes to the columns in this ${tableTypeName}`
}

/**
 * The schema of a table's tab: SHOW_TABLE_SCHEMA shows or hides its columns, and editors of the current version of a
 * table that isn't defined by SQL can open the schema's editor from them
 */
export function useTableSchemaFeature(
  target: ReadyEntityPageTarget,
): TablePanelFeature {
  const { bundle, isCurrentVersion, project } = target
  const entityId = bundle.entity.id!
  const host = useEntityPageActionHost(project.id)
  const { setIsEditing } = useGlobalIsEditingContext()
  const [isShown, setIsShown] = useState(false)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)

  const canEditSchema =
    bundle.permissions.canCertifiedUserEdit &&
    isCurrentVersion &&
    !hasDefiningSqlType(bundle.entityType)

  const toggleSchema = useCallback(() => setIsShown(shown => !shown), [])
  const setEditorOpen = useCallback(
    (open: boolean) => {
      setIsEditorOpen(open)
      setIsEditing(open)
    },
    [setIsEditing],
  )

  const onColumnsUpdated = () => {
    displayToast(
      getSchemaUpdatedMessage(getTableTypeName(bundle.entity)),
      'info',
      {
        title: SCHEMA_UPDATED_TITLE,
      },
    )
    setEditorOpen(false)
    host.onEntityUpdated?.(entityId)
  }

  return {
    hostActions: {
      SHOW_TABLE_SCHEMA: {
        text: isShown ? HIDE_SCHEMA_TEXT : SHOW_SCHEMA_TEXT,
        onClick: toggleSchema,
      },
    },
    panel: isShown && (
      <TableSchemaPanel
        columnModels={bundle.tableBundle?.columnModels ?? []}
        onEditSchema={canEditSchema ? () => setEditorOpen(true) : undefined}
        onClose={toggleSchema}
      />
    ),
    dialogs: canEditSchema && (
      <>
        <TableColumnSchemaEditor
          entityId={entityId}
          open={isEditorOpen}
          onColumnsUpdated={onColumnsUpdated}
          onCancel={() => setIsConfirmingDiscard(true)}
        />
        <ConfirmationDialog
          open={isConfirmingDiscard}
          title={DISCARD_SCHEMA_CHANGES_TITLE}
          content={DISCARD_SCHEMA_CHANGES_MESSAGE}
          onConfirm={() => {
            setIsConfirmingDiscard(false)
            setEditorOpen(false)
          }}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      </>
    ),
  }
}
