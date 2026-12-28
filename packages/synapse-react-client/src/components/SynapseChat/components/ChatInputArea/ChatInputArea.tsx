import Add from '@mui/icons-material/Add'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined'
import SendOutlined from '@mui/icons-material/SendOutlined'
import { Box, IconButton, TextareaAutosize, Tooltip } from '@mui/material'
import { FormEventHandler, KeyboardEventHandler, useMemo } from 'react'
import { getAllowedFileTypesLabel } from '../../utils/attachmentLabels'
import {
  AttachmentStripItem,
  ChatAttachmentStrip,
} from '../ChatAttachmentStrip/ChatAttachmentStrip'
import styles from './ChatInputArea.module.scss'
import { ChatAttachment, ChatAttachmentPolicy } from '../../utils/types'

/** Max number of visible rows the textarea grows to before it scrolls internally. */
export const MAX_CHAT_INPUT_ROWS = 6

export type ChatInputAreaProps = {
  value: string
  onValueChange: (value: string) => void
  attachments: ChatAttachment[]
  onRemoveAttachment: (fileHandleId: string) => void
  /**
   * Invoked when the user sends `value`, with Send or Enter. The caller decides whether it can go
   * out, and clears `value` and `attachments` once it has been sent.
   */
  onSend: () => void
  /** Whether a message can be sent now. Send is also disabled while `value` is blank. */
  canSend: boolean
  /**
   * Whether attachments can be added or removed. Turn this off while a message may be on its way
   * with them.
   * @default true
   */
  canEditAttachments?: boolean
  placeholder?: string
  /** @default false */
  allowAttachments?: boolean
  /** The limits on the files the user can attach, when `allowAttachments` is on */
  attachmentPolicy: ChatAttachmentPolicy
  /** Invoked when the user asks to add files, when `allowAttachments` is on */
  onAddFilesClick: () => void
  /**
   * Uses upload and send icons for the composer's buttons, instead of add and arrow icons.
   * @default false
   */
  refreshedDesign?: boolean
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
 * The caller owns the message text, the attachments and their uploads, and decides when a message
 * can be sent. It sets the text from outside the card (e.g. suggested-prompt pills) and clears the
 * text and attachments only once a send goes through, so a failed send keeps them.
 */
export function ChatInputArea({
  value,
  onValueChange,
  attachments,
  onRemoveAttachment,
  onSend,
  canSend,
  canEditAttachments = true,
  placeholder,
  allowAttachments = false,
  attachmentPolicy,
  onAddFilesClick,
  refreshedDesign = false,
}: ChatInputAreaProps) {
  const actionIcons = refreshedDesign
    ? REFRESHED_ACTION_ICONS
    : ORIGINAL_ACTION_ICONS
  const isSendDisabled = !canSend || !value.trim()

  const handleFormSubmit: FormEventHandler<HTMLFormElement> = event => {
    event.preventDefault()
    onSend()
  }

  const handleTextareaKeyDown: KeyboardEventHandler<
    HTMLTextAreaElement
  > = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      onSend()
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
    <Box component="form" className={styles.card} onSubmit={handleFormSubmit}>
      {allowAttachments && (
        <ChatAttachmentStrip
          items={attachmentItems}
          onRemove={canEditAttachments ? onRemoveAttachment : undefined}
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
              disabled={!canEditAttachments}
              onClick={onAddFilesClick}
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
  )
}

export default ChatInputArea
