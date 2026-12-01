import CurieAvatarHead from '@/assets/mui_components/CurieAvatarHead'
import { GridToolbar } from '@/components/DataGrid/components/GridToolbar/GridToolbar'
import { GridToolbarAction } from '@/components/DataGrid/components/GridToolbar/GridToolbarAction'
import UploadCsvToGridButton from '@/components/DataGrid/components/UploadCsvToGridButton'
import { useExportDataGridToCsv } from '@/components/DataGrid/hooks/useExportDataGridToCsv'
import {
  useReorderColumnsAction,
  UseReorderColumnsActionOptions,
} from '@/components/DataGrid/hooks/useReorderColumnsAction'
import SyncGridWithSourceButton from '@/components/DataGrid/SyncGridWithSourceButton'
import DownloadTwoTone from '@mui/icons-material/DownloadTwoTone'
import { GridSession } from '@sage-bionetworks/synapse-client'
import { ReactNode } from 'react'

export const EXPORT_CSV_LABEL = 'Export CSV'
export const OPEN_CURIE_LABEL = 'Open Curie'

export type SynapseGridToolbarProps = {
  gridSession: GridSession
  isSyncing: boolean
  /** Shown beside the help link, such as the validation error summary */
  startContent?: ReactNode
  undoAction: GridToolbarAction
  redoAction: GridToolbarAction
  reorderColumns: UseReorderColumnsActionOptions
  /** Adds an Open Curie action, which calls this */
  onOpenCurie?: () => void
}

/**
 * The grid's toolbar. Upload and Sync, the actions that apply the grid's data, stay in view however
 * narrow the toolbar is. The rest move into its overflow menu when they do not fit.
 */
export function SynapseGridToolbar({
  gridSession,
  isSyncing,
  startContent,
  undoAction,
  redoAction,
  reorderColumns,
  onOpenCurie,
}: SynapseGridToolbarProps) {
  const { sessionId, sourceEntityId } = gridSession
  const { action: reorderColumnsAction, dialog: reorderColumnsDialog } =
    useReorderColumnsAction(reorderColumns)
  const { exportToCsv, isExporting } = useExportDataGridToCsv({
    gridSessionId: sessionId ?? '',
    filename: 'grid-' + (sourceEntityId ?? 'export'),
  })

  const secondaryActions: GridToolbarAction[] = [
    undoAction,
    redoAction,
    reorderColumnsAction,
  ]
  if (onOpenCurie) {
    secondaryActions.push({
      id: 'openCurie',
      label: OPEN_CURIE_LABEL,
      icon: <CurieAvatarHead />,
      onClick: onOpenCurie,
    })
  }
  if (sessionId) {
    secondaryActions.push({
      id: 'exportCsv',
      label: EXPORT_CSV_LABEL,
      icon: <DownloadTwoTone />,
      onClick: exportToCsv,
      loading: isExporting,
    })
  }

  return (
    <>
      <GridToolbar
        isSyncing={isSyncing}
        startContent={startContent}
        secondaryActions={secondaryActions}
        primaryActions={
          sourceEntityId && (
            <>
              <UploadCsvToGridButton
                sourceEntityId={sourceEntityId}
                gridSessionId={sessionId!}
              />
              <SyncGridWithSourceButton gridSession={gridSession} />
            </>
          )
        }
      />
      {reorderColumnsDialog}
    </>
  )
}

export default SynapseGridToolbar
