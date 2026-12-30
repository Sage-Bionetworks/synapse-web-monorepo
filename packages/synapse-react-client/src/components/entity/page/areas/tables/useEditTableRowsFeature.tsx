import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { useEntityActionPreflight } from '@/components/entity/actions/useEntityActionPreflight'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import { EntityUpdateResult } from '@sage-bionetworks/synapse-client'
import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import EditTableRowsDialog from './EditTableRowsDialog'
import EntityUpdateFailuresDialog from './EntityUpdateFailuresDialog'
import { TablePanelFeature } from './TablePanelFeature'
import {
  getTableEntityEmptyState,
  isQueryResultEditable,
} from './tableEntityState'
import { TableEntityQueryState } from './useTableEntityQuery'

export const EDIT_TABLE_DATA_TOOLTIP = 'Bulk edit cell values'
export const NO_DATA_TO_EDIT_TEXT = 'There is no data to edit'
export const EDIT_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR =
  'Can only edit data in the most recent table/view version.'

/**
 * The Edit Table action (EDIT_TABLE_DATA) of a table's or entity view's tab, which edits the page of results shown.
 * It is shown once a query's results can be edited (every column selected is one of the table's), hidden while a
 * query runs, and disabled when querying the table can return nothing.
 */
export function useEditTableRowsFeature(
  target: ReadyEntityPageTarget,
  query: TableEntityQueryState,
): TablePanelFeature {
  const { bundle, isCurrentVersion } = target
  const { resultBundle, isQuerying } = query
  const { setIsEditing } = useGlobalIsEditingContext()
  const { runChecked, dialog: preflightDialog } = useEntityActionPreflight(
    bundle.permissions,
  )
  const [editedResults, setEditedResults] = useState<QueryResultBundle>()
  const [failures, setFailures] = useState<EntityUpdateResult[]>([])

  const hasQueryableData = getTableEntityEmptyState(bundle) == null
  const isResultEditable =
    !isQuerying &&
    resultBundle != null &&
    isQueryResultEditable(resultBundle, bundle.entityType, bundle.entity.id!)

  function closeEditor() {
    setIsEditing(false)
    setEditedResults(undefined)
  }

  return {
    hostActions: {
      EDIT_TABLE_DATA: {
        ...(hasQueryableData
          ? { tooltipText: EDIT_TABLE_DATA_TOOLTIP }
          : { disabled: true, text: NO_DATA_TO_EDIT_TEXT }),
        // Only hides: whether the user may edit the table is the menu's rule
        ...(hasQueryableData && !isResultEditable && { visible: false }),
        onClick: () => {
          if (!isCurrentVersion) {
            displayToast(EDIT_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR, 'danger')
            return
          }
          runChecked('upload', () => {
            setIsEditing(true)
            setEditedResults(resultBundle)
          })
        },
      },
    },
    dialogs: (
      <>
        {preflightDialog}
        {editedResults && (
          <EditTableRowsDialog
            entity={bundle.entity}
            queryResultBundle={editedResults}
            onClose={closeEditor}
            onSaved={saveFailures => {
              closeEditor()
              setFailures(saveFailures)
            }}
          />
        )}
        {failures.length > 0 && (
          <EntityUpdateFailuresDialog
            failures={failures}
            onClose={() => setFailures([])}
          />
        )}
      </>
    ),
  }
}
