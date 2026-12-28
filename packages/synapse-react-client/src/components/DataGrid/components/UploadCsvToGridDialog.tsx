import { GridSize } from '@/components/DataGrid/utils/gridCellUsage'
import {
  getGridCsvImportSizeWarning,
  GRID_CELL_LIMIT_ADVICE,
} from '@/components/DataGrid/utils/gridUploadSizeWarning'
import { DialogBase } from '@/components/DialogBase'
import { UploadLimitations } from '@/components/file/upload/UploadLimitations'
import CsvPreviewDialog from '@/components/table/CsvPreview/CsvPreviewDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useImportCsvIntoGrid } from '@/synapse-queries/grid/useImportCsvIntoGrid'
import { LinearProgress, Stack, Typography } from '@mui/material'
import { GridCsvImportResponse } from '@sage-bionetworks/synapse-client'
import noop from 'lodash-es/noop'
import upperFirst from 'lodash-es/upperFirst'
import pluralize from 'pluralize'

export const UPLOAD_CSV_DIALOG_TITLE = 'Upload a CSV'
export const CSV_UPLOAD_LIMITATIONS = [
  '1 file maximum',
  'Allowed file type: csv',
  GRID_CELL_LIMIT_ADVICE,
]
export const CSV_IMPORT_PROGRESS_TITLE = 'Updating your sheet'
export const CSV_IMPORT_PROGRESS_MESSAGE =
  'We’re applying changes from your file.'
export const CSV_IMPORT_ERROR_TITLE = 'We couldn’t update your sheet'

type UploadCsvToGridDialogProps = {
  gridSessionId: string
  /** The grid's size, from `getGridSize`, to warn about a CSV that could make it too large */
  gridSize: GridSize
  open: boolean
  onClose: () => void
  onComplete: () => void
}

function formatRowCount(count: number) {
  return `${count.toLocaleString()} ${pluralize('row', count)}`
}

export function getUpdateMessage({
  createdCount = 0,
  updatedCount = 0,
}: GridCsvImportResponse): string {
  const changes = [
    updatedCount > 0 && `updated ${formatRowCount(updatedCount)}`,
    createdCount > 0 && `added ${formatRowCount(createdCount)}`,
  ].filter(Boolean)
  if (changes.length === 0) {
    return 'Success! No rows were updated or added.'
  }
  return `Success! ${upperFirst(changes.join(', '))}`
}

/** Shown while the import runs. It can't be dismissed, so the import's result always has a place to show. */
function CsvImportProgressDialog({ open }: { open: boolean }) {
  return (
    <DialogBase
      open={open}
      title={CSV_IMPORT_PROGRESS_TITLE}
      hasCloseButton={false}
      onCancel={noop}
      content={
        <Stack sx={{ gap: 2 }}>
          <Typography>{CSV_IMPORT_PROGRESS_MESSAGE}</Typography>
          <LinearProgress aria-label={CSV_IMPORT_PROGRESS_TITLE} />
        </Stack>
      }
    />
  )
}

/**
 * Uploads one CSV file and imports it into a grid, adding new rows and updating existing ones.
 * Reports the result in a toast, or returns to the CSV preview with the error so the user can try
 * again.
 */
export default function UploadCsvToGridDialog(
  props: UploadCsvToGridDialogProps,
) {
  const { gridSessionId, gridSize, open, onClose, onComplete } = props

  const {
    mutate: importCsvIntoGrid,
    status,
    error,
  } = useImportCsvIntoGrid({
    onSuccess: result => {
      displayToast(getUpdateMessage(result), 'success')
      onComplete()
    },
  })

  return (
    <>
      <CsvPreviewDialog
        key={String(open)}
        // Stays mounted while the import runs, so a failed import returns to the same preview
        open={open && (status === 'idle' || status === 'error')}
        title={UPLOAD_CSV_DIALOG_TITLE}
        uploadInstructions={
          <UploadLimitations limitations={CSV_UPLOAD_LIMITATIONS} />
        }
        getFileWarning={(file, columnCount) =>
          getGridCsvImportSizeWarning(gridSize, file, columnCount)
        }
        onClose={onClose}
        onConfirm={(fileHandleId, schema, csvDescriptor) => {
          importCsvIntoGrid({
            concreteType:
              'org.sagebionetworks.repo.model.grid.GridCsvImportRequest',
            sessionId: gridSessionId,
            fileHandleId,
            csvDescriptor,
            schema,
          })
        }}
        errorTitle={CSV_IMPORT_ERROR_TITLE}
        errorMessage={error?.message}
      />
      <CsvImportProgressDialog open={status === 'pending'} />
    </>
  )
}
