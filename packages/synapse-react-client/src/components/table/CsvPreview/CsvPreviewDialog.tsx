import { DialogBase } from '@/components/DialogBase'
import CsvUploadPreviewContent from '@/components/table/CsvPreview/CsvUploadPreviewContent'
import useCsvUploadPreview, {
  CsvUploadPreviewStep,
} from '@/components/table/CsvPreview/useCsvUploadPreview'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Button from '@mui/material/Button'
import {
  ColumnModel,
  CsvTableDescriptor,
} from '@sage-bionetworks/synapse-client'
import { ReactNode, useCallback } from 'react'

export type CsvPreviewDialogProps = {
  /** Whether the dialog is open */
  open: boolean
  /** @default 'Upload CSV' */
  title?: string
  /** Shown below the file picker, until a file is uploaded */
  uploadInstructions?: ReactNode
  /** Callback when the dialog is closed */
  onClose: () => void
  /** Whether the confirm action is pending */
  confirmIsPending?: boolean
  /** An optional error message to display above the dialog's content */
  errorMessage?: string
  /** A summary shown as the title of the error message */
  errorTitle?: string
  /** Callback when the user confirms the column models
   * @param dataFileHandleId - The file handle ID of the uploaded CSV
   * @param columnModels - The confirmed column models
   */
  onConfirm: (
    dataFileHandleId: string,
    columnModels: ColumnModel[],
    csvTableDescriptor: CsvTableDescriptor,
  ) => void
}

export default function CsvPreviewDialog(props: CsvPreviewDialogProps) {
  const {
    open,
    title = 'Upload CSV',
    uploadInstructions,
    onClose,
    onConfirm,
    confirmIsPending,
    errorMessage,
    errorTitle,
  } = props

  const csvUploadPreviewWorkflow = useCsvUploadPreview()

  const handlePreviewConfirm = useCallback(() => {
    const suggestedColumns =
      csvUploadPreviewWorkflow.csvPreviewData?.suggestedColumns
    if (!suggestedColumns) {
      return
    }

    if (csvUploadPreviewWorkflow.uploadedFileHandleId != null) {
      onConfirm(
        csvUploadPreviewWorkflow.uploadedFileHandleId,
        suggestedColumns,
        csvUploadPreviewWorkflow.csvTableDescriptor,
      )
    }
  }, [
    csvUploadPreviewWorkflow.csvPreviewData,
    csvUploadPreviewWorkflow.uploadedFileHandleId,
    csvUploadPreviewWorkflow.csvTableDescriptor,
    onConfirm,
  ])

  return (
    <DialogBase
      maxWidth={'lg'}
      title={title}
      onCancel={onClose}
      open={open}
      content={
        <>
          {errorMessage && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorTitle && <AlertTitle>{errorTitle}</AlertTitle>}
              {errorMessage}
            </Alert>
          )}
          <CsvUploadPreviewContent workflow={csvUploadPreviewWorkflow} />
          {csvUploadPreviewWorkflow.step === CsvUploadPreviewStep.UPLOAD_CSV &&
            uploadInstructions}
        </>
      }
      actions={
        <>
          <Button
            variant={'outlined'}
            disabled={csvUploadPreviewWorkflow.isLoadingPreview}
            onClick={() => {
              onClose()
            }}
          >
            Cancel
          </Button>
          {csvUploadPreviewWorkflow.step ===
            CsvUploadPreviewStep.COLUMN_PREVIEW && (
            <Button
              disabled={csvUploadPreviewWorkflow.isLoadingPreview}
              variant={'contained'}
              onClick={handlePreviewConfirm}
              loading={confirmIsPending}
            >
              Confirm
            </Button>
          )}
        </>
      }
    />
  )
}
