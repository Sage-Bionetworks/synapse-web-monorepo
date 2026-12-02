import { GridToolbarAction } from '@/components/DataGrid/components/GridToolbar/GridToolbarAction'
import ReorderColumnsDialog from '@/components/DataGrid/components/ReorderColumnsDialog'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import { JSONSchema7 } from 'json-schema'
import { useMemo, useState } from 'react'

export const REORDER_COLUMNS_LABEL = 'Reorder Columns'

export type UseReorderColumnsActionOptions = {
  columnNames: string[]
  columnOrder: number[]
  jsonSchema: JSONSchema7 | undefined
  upsertKey?: string[]
  canRemoveColumns?: boolean
  onReorder: (newColumnOrder: number[]) => void
}

/**
 * The toolbar action that opens the ReorderColumnsDialog, which is disabled while there are fewer
 * than two columns, and the dialog to render. The dialog's open state lives here rather than with
 * the action's button, so the dialog stays open if the toolbar moves the action into its overflow menu.
 */
export function useReorderColumnsAction({
  columnNames,
  columnOrder,
  jsonSchema,
  upsertKey,
  canRemoveColumns,
  onReorder,
}: UseReorderColumnsActionOptions) {
  const [showDialog, setShowDialog] = useState(false)

  const isDisabled = columnOrder.length < 2
  const action = useMemo<GridToolbarAction>(
    () => ({
      id: 'reorderColumns',
      label: REORDER_COLUMNS_LABEL,
      icon: <SwapHoriz />,
      onClick: () => setShowDialog(true),
      disabled: isDisabled,
    }),
    [isDisabled],
  )

  const dialog = showDialog && (
    // Explicitly unmount the dialog when it is closed so its working order resets
    <ReorderColumnsDialog
      open={showDialog}
      columnNames={columnNames}
      columnOrder={columnOrder}
      jsonSchema={jsonSchema}
      upsertKey={upsertKey}
      canRemoveColumns={canRemoveColumns}
      onSave={newColumnOrder => {
        onReorder(newColumnOrder)
        setShowDialog(false)
      }}
      onCancel={() => setShowDialog(false)}
    />
  )

  return { action, dialog }
}

export default useReorderColumnsAction
