import { useCreateWorkingCopy } from '@/components/entity/actions/useCreateWorkingCopy'
import { TableQuery } from '@sage-bionetworks/synapse-client'
import { TablePanelFeature } from './TablePanelFeature'
import { TableEntityQueryState } from './useTableEntityQuery'

/**
 * CREATE_NEW_GRID of a table's tab: a working copy of the query on screen, with its filters and sort. The action's
 * rules show it only for tables and entity views.
 */
export function useTableWorkingCopyFeature(
  query: TableEntityQueryState,
): TablePanelFeature {
  const { createWorkingCopy, isCreatingWorkingCopy, dialog } =
    useCreateWorkingCopy()
  return {
    hostActions: {
      CREATE_NEW_GRID: {
        disabled: isCreatingWorkingCopy,
        onClick: () =>
          createWorkingCopy({
            concreteType:
              'org.sagebionetworks.repo.model.grid.CreateGridRequest',
            initialQuery: query.currentQuery as TableQuery,
          }),
      },
    },
    dialogs: dialog,
  }
}
