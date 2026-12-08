import {
  BasicFileHandleUpload,
  FileUploadHandle,
} from '@/components/file/upload/BasicFileHandleUpload'
import { UploadLimitations } from '@/components/file/upload/UploadLimitations'
import { FileSelectionError } from '@/components/file/upload/validateFileSelection'
import { UploaderState } from '@/utils/hooks/useUploadFileEntity/useUploadFiles'
import { Alert, AlertTitle, Button } from '@mui/material'
import { Ref, useState } from 'react'
import { DialogBase } from '@/components/DialogBase'
import { getAttachmentConstraints } from '../../utils/attachmentConstraints'
import {
  getAttachmentErrorMessage,
  getAttachmentLimitations,
} from '../../utils/attachmentLabels'
import { ChatAttachment, ChatAttachmentPolicy } from '../../utils/types'

export const ADD_FILES_DIALOG_TITLE = 'Add files'

export type AddFilesDialogProps = {
  open: boolean
  /** @default ADD_FILES_DIALOG_TITLE */
  title?: string
  /**
   * Invoked when the dialog should close (Cancel, Done, backdrop click, or the close button).
   * Attachments that finished uploading remain attached, and uploads still in progress are
   * attached when they finish -- both buttons close the dialog the same way; removing an
   * attachment is done via its chip's own remove control in the strip, not through this dialog.
   */
  onClose: () => void
  /** The number of attachments already attached, used to enforce the max attachment count cumulatively. */
  currentAttachmentCount: number
  attachmentPolicy: ChatAttachmentPolicy
  /** Invoked once per file, in upload-completion order, as each upload finishes. */
  onAttachmentUploaded: (attachment: ChatAttachment) => void
  /** Invoked whenever the uploader's state changes, so the caller can disable Send while uploading. */
  onUploadStateChange?: (state: UploaderState) => void
  /**
   * The dialog's uploader, which also uploads files chosen outside the dialog, such as files dropped
   * on the chat. It stays mounted while the dialog is closed. It uploads files as they are, so check
   * them against the attachment policy first.
   */
  ref?: Ref<FileUploadHandle>
}

/**
 * Modal for attaching local files to a Curie chat message. Files are uploaded immediately on
 * selection (see BasicFileHandleUpload); this dialog is a thin wrapper that applies the chat
 * attachment limits and surfaces validation errors inline.
 */
export function AddFilesDialog({
  open,
  title = ADD_FILES_DIALOG_TITLE,
  onClose,
  currentAttachmentCount,
  attachmentPolicy,
  onAttachmentUploaded,
  onUploadStateChange,
  ref,
}: AddFilesDialogProps) {
  const [validationError, setValidationError] =
    useState<FileSelectionError | null>(null)
  const validationErrorMessage =
    validationError &&
    getAttachmentErrorMessage(validationError.reason, attachmentPolicy)

  return (
    <DialogBase
      open={open}
      onCancel={onClose}
      title={title}
      maxWidth="sm"
      // Uploads keep going after the dialog closes, so the uploader stays mounted to report when
      // they finish; otherwise the caller would wait on them forever
      DialogProps={{ keepMounted: true }}
      content={
        <>
          <BasicFileHandleUpload
            ref={ref}
            allowMultipleUpload={true}
            disableFolderUpload={true}
            disableDragAndDrop={true}
            {...getAttachmentConstraints(
              attachmentPolicy,
              currentAttachmentCount,
            )}
            onValidationError={setValidationError}
            onStateChange={onUploadStateChange}
            onFileUploadComplete={(fileHandleId, file) => {
              onAttachmentUploaded({
                fileHandleId,
                fileName: file.name,
                contentType: file.type,
                sizeBytes: file.size,
              })
            }}
          />
          <UploadLimitations
            limitations={getAttachmentLimitations(attachmentPolicy)}
          />
          {validationErrorMessage && (
            <Alert severity="error" sx={{ mt: 2 }}>
              <AlertTitle>{validationErrorMessage.title}</AlertTitle>
              {validationErrorMessage.detail}
            </Alert>
          )}
        </>
      }
      actions={
        <>
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="contained" onClick={onClose}>
            Done
          </Button>
        </>
      }
    />
  )
}

export default AddFilesDialog
