import { UPLOAD_ILLUSTRATION_URL } from '@/components/file/upload/UploadFilePanel'
import {
  FileSelectionConstraints,
  FileSelectionErrorReason,
  validateFileSelection,
} from '@/components/file/upload/validateFileSelection'
import { useFileDrop } from '@/utils/hooks/useFileDrop'
import { Button, Typography } from '@mui/material'
import classNames from 'classnames'
import { useState } from 'react'
import { getAttachmentConstraints } from '../../utils/attachmentConstraints'
import {
  getAttachmentErrorMessage,
  getAttachmentLimitations,
} from '../../utils/attachmentLabels'
import { ChatAttachmentPolicy } from '../../utils/types'
import styles from './ChatFileDropZone.module.scss'

export const FILE_DROP_ZONE_LABEL = 'File drop zone'
export const DROP_FILES_TEXT = 'Drop file to upload'
export const DISMISS_DROP_ERROR_LABEL = 'Dismiss'

export type ChatFileDropZoneProps = {
  /**
   * The element files are dropped on to attach them. While it is set, files dragged anywhere over
   * the page show the drop zone. While null, dragging files does nothing.
   */
  target: HTMLElement | null
  /**
   * While true, files can't be dropped, e.g. while a message is being sent
   * @default false
   */
  disabled?: boolean
  attachmentPolicy: ChatAttachmentPolicy
  /** The number of files already attached to the message, which count toward its maximum */
  currentAttachmentCount: number
  /** Called with the dropped files, once they are known to be within the policy's limits */
  onDropFiles: (files: File[]) => void
}

/** The limit that the files being dragged break, as far as a browser can tell before the drop */
function getDraggedFilesError(
  draggedFileTypes: string[],
  constraints: FileSelectionConstraints,
): FileSelectionErrorReason | null {
  // A blank type is one the browser can't tell during the drag, so it is checked after the drop
  const draggedFiles = draggedFileTypes.map(type => ({
    type: type || undefined,
  }))
  return validateFileSelection(draggedFiles, constraints)?.reason ?? null
}

/**
 * Covers its positioned parent while files are dragged over the page, and attaches the files
 * dropped on `target`. It shows the attachment limits, or the limit the files break: their type and
 * count during the drag, and their size once dropped, as browsers don't expose it before. An error
 * from a drop stays until it is dismissed or another drag starts.
 */
export function ChatFileDropZone({
  target,
  disabled = false,
  attachmentPolicy,
  currentAttachmentCount,
  onDropFiles,
}: ChatFileDropZoneProps) {
  const [dropError, setDropError] = useState<FileSelectionErrorReason | null>(
    null,
  )
  const constraints = getAttachmentConstraints(
    attachmentPolicy,
    currentAttachmentCount,
  )
  const { dragState, draggedFileTypes } = useFileDrop({
    target,
    disabled,
    onDragStart: () => setDropError(null),
    onDrop: files => {
      const error = validateFileSelection(files, constraints)
      setDropError(error?.reason ?? null)
      if (!error) {
        onDropFiles(files)
      }
    },
  })

  const isDragging = dragState !== 'idle'
  if (!isDragging && !dropError) {
    return null
  }

  const error = isDragging
    ? getDraggedFilesError(draggedFileTypes, constraints)
    : dropError
  const errorMessage =
    error && getAttachmentErrorMessage(error, attachmentPolicy)
  const dismissDropError = () => setDropError(null)

  return (
    <section
      aria-label={FILE_DROP_ZONE_LABEL}
      className={classNames(styles.dropZone, {
        [styles.active]: dragState === 'overTarget',
        [styles.error]: errorMessage,
      })}
    >
      <img
        className={styles.illustration}
        src={UPLOAD_ILLUSTRATION_URL}
        alt=""
      />
      {errorMessage ? (
        <div role="alert" className={styles.message}>
          <Typography
            className={styles.errorTitle}
            variant="headline3"
            component="p"
          >
            {errorMessage.title}
          </Typography>
          <Typography className={styles.detail} variant="body1">
            {errorMessage.detail}
          </Typography>
        </div>
      ) : (
        <div className={styles.message}>
          <Typography
            variant="headline3"
            component="p"
            sx={{ color: 'primary.main' }}
          >
            {DROP_FILES_TEXT}
          </Typography>
          <Typography className={styles.detail} variant="body1">
            {getAttachmentLimitations(attachmentPolicy).map(limitation => (
              <span key={limitation}>{limitation}</span>
            ))}
          </Typography>
        </div>
      )}
      {!isDragging && (
        <Button
          variant="outlined"
          // The error covers the chat, so it takes focus to be dismissed from the keyboard
          autoFocus
          onClick={dismissDropError}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              dismissDropError()
            }
          }}
        >
          {DISMISS_DROP_ERROR_LABEL}
        </Button>
      )}
    </section>
  )
}

export default ChatFileDropZone
