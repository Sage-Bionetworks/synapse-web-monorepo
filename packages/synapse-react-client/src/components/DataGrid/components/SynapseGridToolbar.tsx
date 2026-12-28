import CurieAvatarHead from '@/assets/mui_components/CurieAvatarHead'
import { GridToolbar } from '@/components/DataGrid/components/GridToolbar/GridToolbar'
import { GridToolbarAction } from '@/components/DataGrid/components/GridToolbar/GridToolbarAction'
import UploadToGridButton from '@/components/DataGrid/components/UploadToGridButton/UploadToGridButton'
import { useExportDataGridToCsv } from '@/components/DataGrid/hooks/useExportDataGridToCsv'
import {
  useReorderColumnsAction,
  UseReorderColumnsActionOptions,
} from '@/components/DataGrid/hooks/useReorderColumnsAction'
import SyncGridWithSourceButton from '@/components/DataGrid/SyncGridWithSourceButton'
import { GridSize } from '@/components/DataGrid/utils/gridCellUsage'
import DownloadTwoTone from '@mui/icons-material/DownloadTwoTone'
import RedoIcon from '@mui/icons-material/Redo'
import UndoIcon from '@mui/icons-material/Undo'
import { GridSession } from '@sage-bionetworks/synapse-client'
import { ReactNode, useMemo } from 'react'

export const UNDO_LABEL = 'Undo'
export const REDO_LABEL = 'Redo'
export const EXPORT_CSV_LABEL = 'Export CSV'
export const OPEN_CURIE_LABEL = 'Open Curie'

export type SynapseGridToolbarProps = {
  gridSession: GridSession
  /** The grid's size, from `getGridSize`, so Upload can warn about a CSV that could make it too large */
  gridSize: GridSize
  isSyncing: boolean
  /** Shown beside the help link, such as the validation error summary */
  startContent?: ReactNode
  canUndo: boolean
  onUndo: () => void
  canRedo: boolean
  onRedo: () => void
  reorderColumns: UseReorderColumnsActionOptions
  /** Adds an Open Curie action, which calls this */
  onOpenCurie?: () => void
  /** Whether Sync can prompt the user to import source changes yet, such as once the grid has loaded */
  canPromptSourceImport: boolean
  /** Lets Upload send supporting documents to Curie, which calls this */
  onSendFilesToCurie?: () => void
}

/**
 * The grid's toolbar. Upload and Sync, the actions that apply the grid's data, stay in view however
 * narrow the toolbar is. The rest move into its overflow menu when they do not fit.
 */
export function SynapseGridToolbar({
  gridSession,
  gridSize,
  isSyncing,
  startContent,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  reorderColumns,
  onOpenCurie,
  canPromptSourceImport,
  onSendFilesToCurie,
}: SynapseGridToolbarProps) {
  const { sessionId, sourceEntityId } = gridSession
  const { action: reorderColumnsAction, dialog: reorderColumnsDialog } =
    useReorderColumnsAction(reorderColumns)
  const { exportToCsv, isExporting } = useExportDataGridToCsv({
    // Export CSV is offered only with a session id, so an empty id is never exported
    gridSessionId: sessionId ?? '',
    filename: 'grid-' + (sourceEntityId ?? 'export'),
  })

  const secondaryActions = useMemo(() => {
    const actions: GridToolbarAction[] = [
      {
        id: 'undo',
        label: UNDO_LABEL,
        icon: <UndoIcon />,
        onClick: onUndo,
        disabled: !canUndo,
      },
      {
        id: 'redo',
        label: REDO_LABEL,
        icon: <RedoIcon />,
        onClick: onRedo,
        disabled: !canRedo,
      },
      reorderColumnsAction,
    ]
    if (onOpenCurie) {
      actions.push({
        id: 'openCurie',
        label: OPEN_CURIE_LABEL,
        icon: <CurieAvatarHead />,
        onClick: onOpenCurie,
      })
    }
    if (sessionId) {
      actions.push({
        id: 'exportCsv',
        label: EXPORT_CSV_LABEL,
        icon: <DownloadTwoTone />,
        onClick: exportToCsv,
        loading: isExporting,
      })
    }
    return actions
  }, [
    canUndo,
    onUndo,
    canRedo,
    onRedo,
    reorderColumnsAction,
    onOpenCurie,
    sessionId,
    exportToCsv,
    isExporting,
  ])

  return (
    <>
      <GridToolbar
        isSyncing={isSyncing}
        startContent={startContent}
        secondaryActions={secondaryActions}
        primaryActions={
          sessionId && (
            <>
              <UploadToGridButton
                gridSessionId={sessionId}
                gridSize={gridSize}
                sourceEntityId={sourceEntityId}
                onSendFilesToCurie={onSendFilesToCurie}
              />
              {sourceEntityId && (
                <SyncGridWithSourceButton
                  key={sessionId}
                  gridSession={gridSession}
                  canPrompt={canPromptSourceImport}
                />
              )}
            </>
          )
        }
      />
      {reorderColumnsDialog}
    </>
  )
}

export default SynapseGridToolbar
