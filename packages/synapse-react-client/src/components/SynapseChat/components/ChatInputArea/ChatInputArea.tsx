import Add from '@mui/icons-material/Add'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined'
import SendOutlined from '@mui/icons-material/SendOutlined'
import { Box, IconButton, TextareaAutosize, Tooltip } from '@mui/material'
import {
  Dispatch,
  FormEventHandler,
  KeyboardEventHandler,
  Ref,
  SetStateAction,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { FileUploadHandle } from '@/components/file/upload/BasicFileHandleUpload'
import { getAllowedFileTypesLabel } from '../../utils/attachmentLabels'
import {
  AddFilesDialog,
  AddFilesDialogProps,
} from '../AddFilesDialog/AddFilesDialog'
import {
  AttachmentStripItem,
  ChatAttachmentStrip,
} from '../ChatAttachmentStrip/ChatAttachmentStrip'
import styles from './ChatInputArea.module.scss'
import {
  ChatAttachment,
  ChatAttachmentAdvice,
  ChatAttachmentPolicy,
} from '../../utils/types'

/** Max number of visible rows the textarea grows to before it scrolls internally. */
export const MAX_CHAT_INPUT_ROWS = 6

/** How the Add files dialog looks when it opens from outside the composer */
export type AddFilesDialogOptions = Pick<AddFilesDialogProps, 'title'>

export type ChatInputAreaHandle = {
  /** Opens the Add files dialog, attaching uploaded files to the next message. */
  openAddFilesDialog: (options?: AddFilesDialogOptions) => void
  /**
   * Sends `message` with the composer's attachments, as Send does with the typed text. Does nothing
   * while the composer is disabled or an attachment is uploading.
   */
  sendMessage: (message: string) => void
  /**
   * Uploads files chosen outside the composer, such as files dropped on the chat, and attaches each
   * one when it finishes, as the Add files dialog does. Check the files against the attachment
   * policy first.
   */
  uploadFiles: (files: File[]) => void
}

export type ChatInputAreaProps = {
  value: string
  onValueChange: (value: string) => void
  attachments: ChatAttachment[]
  onAttachmentsChange: Dispatch<SetStateAction<ChatAttachment[]>>
  /** The caller clears `value` and `attachments` once the message has been sent. */
  onSend: (message: string, attachments: ChatAttachment[]) => void
  placeholder?: string
  /** A session is being created, or a response is in flight. */
  disabled?: boolean
  /** @default false */
  allowAttachments?: boolean
  /** The limits on the files the user can attach, when `allowAttachments` is on */
  attachmentPolicy: ChatAttachmentPolicy
  /** Advice shown in the Add files dialog, when `allowAttachments` is on */
  attachmentAdvice?: ChatAttachmentAdvice
  /** Called when attachments start or finish uploading. Nothing can be sent while they upload. */
  onUploadingChange?: (isUploading: boolean) => void
  /**
   * Uses upload and send icons for the composer's buttons, instead of add and arrow icons.
   * @default false
   */
  refreshedDesign?: boolean
  ref?: Ref<ChatInputAreaHandle>
}

const ORIGINAL_ACTION_ICONS = { attach: <Add />, send: <ArrowUpward /> }
const REFRESHED_ACTION_ICONS = {
  attach: <FileUploadOutlined />,
  send: <SendOutlined />,
}

const actionButtonSx = {
  height: '36px',
  px: '12px',
  border: '1px solid',
  borderColor: 'grey.300',
  borderRadius: '1px',
}

/**
 * The chat composer: a bordered card containing a conditional attachment strip, an
 * auto-growing borderless text input, and a right-aligned row of actions (attach + send).
 * Owns attachment upload progress. The message text and attachments are controlled by the caller,
 * which sets the text from outside the card (e.g. suggested-prompt pills) and clears both only
 * once a send goes through, so a failed send keeps them.
 */
export function ChatInputArea({
  value,
  onValueChange,
  attachments,
  onAttachmentsChange,
  onSend,
  placeholder,
  disabled = false,
  allowAttachments = false,
  attachmentPolicy,
  attachmentAdvice,
  onUploadingChange,
  refreshedDesign = false,
  ref,
}: ChatInputAreaProps) {
  const actionIcons = refreshedDesign
    ? REFRESHED_ACTION_ICONS
    : ORIGINAL_ACTION_ICONS
  const [isAddFilesDialogOpen, setIsAddFilesDialogOpen] = useState(false)
  const [addFilesDialogOptions, setAddFilesDialogOptions] =
    useState<AddFilesDialogOptions>({})
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)
  // Each message gets a new Add files dialog, so it lists only that message's uploads
  const [addFilesDialogKey, setAddFilesDialogKey] = useState(0)
  const uploaderRef = useRef<FileUploadHandle>(null)

  const isSendBlocked = disabled || isUploadingAttachments
  const isSendDisabled = isSendBlocked || !value.trim()

  const send = (message: string) => {
    const trimmedMessage = message.trim()
    if (isSendBlocked || !trimmedMessage) {
      return
    }
    onSend(trimmedMessage, attachments)
    setAddFilesDialogKey(key => key + 1)
  }

  const openAddFilesDialog = (options: AddFilesDialogOptions = {}) => {
    setAddFilesDialogOptions(options)
    setIsAddFilesDialogOpen(true)
  }

  // Recreated on every render, so `sendMessage` sends the current attachments
  useImperativeHandle(ref, () => ({
    openAddFilesDialog,
    sendMessage: send,
    uploadFiles: files => uploaderRef.current?.handleUploads(files),
  }))

  const handleFormSubmit: FormEventHandler<HTMLFormElement> = event => {
    event.preventDefault()
    send(value)
  }

  const handleTextareaKeyDown: KeyboardEventHandler<
    HTMLTextAreaElement
  > = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send(value)
    }
  }

  const attachmentItems: AttachmentStripItem[] = useMemo(
    () =>
      attachments.map(attachment => ({
        fileHandleId: attachment.fileHandleId,
        label: attachment.fileName,
        contentType: attachment.contentType,
      })),
    [attachments],
  )

  return (
    <>
      <Box component="form" className={styles.card} onSubmit={handleFormSubmit}>
        {allowAttachments && (
          <ChatAttachmentStrip
            items={attachmentItems}
            // While disabled, the attachments may already be on their way with a message
            onRemove={
              disabled
                ? undefined
                : fileHandleId =>
                    onAttachmentsChange(prev =>
                      prev.filter(a => a.fileHandleId !== fileHandleId),
                    )
            }
          />
        )}
        <TextareaAutosize
          className={styles.textarea}
          minRows={1}
          maxRows={MAX_CHAT_INPUT_ROWS}
          value={value}
          onChange={e => onValueChange(e.target.value)}
          onKeyDown={handleTextareaKeyDown}
          placeholder={placeholder}
        />
        <div className={styles.actions}>
          {allowAttachments && (
            <Tooltip
              title={`Upload files (${getAllowedFileTypesLabel(attachmentPolicy)})`}
              placement="left"
            >
              <IconButton
                type="button"
                aria-label="Add files"
                disabled={disabled}
                onClick={() => openAddFilesDialog()}
                sx={actionButtonSx}
              >
                {actionIcons.attach}
              </IconButton>
            </Tooltip>
          )}
          <IconButton
            type="submit"
            aria-label="Send message"
            disabled={isSendDisabled}
            sx={actionButtonSx}
          >
            {actionIcons.send}
          </IconButton>
        </div>
      </Box>
      {allowAttachments && (
        <AddFilesDialog
          key={addFilesDialogKey}
          {...addFilesDialogOptions}
          ref={uploaderRef}
          open={isAddFilesDialogOpen}
          onClose={() => setIsAddFilesDialogOpen(false)}
          attachments={attachments}
          attachmentPolicy={attachmentPolicy}
          attachmentAdvice={attachmentAdvice}
          onAttachmentUploaded={attachment =>
            onAttachmentsChange(prev => [...prev, attachment])
          }
          onUploadStateChange={state => {
            const isUploading = state === 'UPLOADING'
            setIsUploadingAttachments(isUploading)
            onUploadingChange?.(isUploading)
          }}
        />
      )}
    </>
  )
}

export default ChatInputArea
