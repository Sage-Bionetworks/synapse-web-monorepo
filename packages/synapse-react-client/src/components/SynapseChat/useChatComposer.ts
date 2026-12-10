import { useCallback, useRef, useState } from 'react'
import { FileUploadHandle } from '@/components/file/upload/BasicFileHandleUpload'
import { AddFilesDialogProps } from './components/AddFilesDialog/AddFilesDialog'
import { ChatAttachment } from './utils/types'

/** How the Add files dialog looks when it opens from outside the chat */
export type AddFilesDialogOptions = Pick<AddFilesDialogProps, 'title'>

/** A message on its way out, with the attachments it takes from the composer */
export type OutgoingMessage = {
  message: string
  attachments: ChatAttachment[]
}

export type ChatComposer = {
  text: string
  setText: (text: string) => void
  /** The files attached to the next message */
  attachments: ChatAttachment[]
  removeAttachment: (fileHandleId: string) => void
  /** Whether a message can be sent: none is on its way, and no file is uploading */
  canSend: boolean
  /** Whether files can be attached or removed, which they can't while a message may be taking them */
  canEditAttachments: boolean
  /**
   * Returns `message`, trimmed, with the composer's attachments, unless it is blank or a message
   * can't be sent now. The composer keeps both until `clearSentMessage`.
   */
  prepareSend: (message: string) => OutgoingMessage | undefined
  /** Clears a sent message from the composer, keeping anything edited since it was prepared */
  clearSentMessage: (outgoing: OutgoingMessage) => void
  openAddFilesDialog: (options?: AddFilesDialogOptions) => void
  /** Uploads files chosen outside the Add files dialog, such as files dropped on the chat */
  uploadFiles: (files: File[]) => void
  /** The `key` of the Add files dialog */
  addFilesDialogKey: number
  addFilesDialogProps: Pick<
    AddFilesDialogProps,
    | 'title'
    | 'open'
    | 'onClose'
    | 'currentAttachmentCount'
    | 'onAttachmentUploaded'
    | 'onUploadStateChange'
    | 'ref'
  >
}

/**
 * The chat composer's state: the message being written, its attachments, and the Add files dialog
 * that uploads them. It decides whether a message can be sent, and leaves sending it to the caller.
 *
 * @param isBusy whether a message is on its way
 */
export function useChatComposer(isBusy: boolean): ChatComposer {
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [isAddFilesDialogOpen, setIsAddFilesDialogOpen] = useState(false)
  const [addFilesDialogOptions, setAddFilesDialogOptions] =
    useState<AddFilesDialogOptions>({})
  const [addFilesDialogKey, setAddFilesDialogKey] = useState(0)
  const uploaderRef = useRef<FileUploadHandle>(null)

  const canSend = !isBusy && !isUploading

  const openAddFilesDialog = useCallback(
    (options: AddFilesDialogOptions = {}) => {
      setAddFilesDialogOptions(options)
      setIsAddFilesDialogOpen(true)
    },
    [],
  )

  const prepareSend = (message: string) => {
    const trimmedMessage = message.trim()
    if (!canSend || !trimmedMessage) {
      return undefined
    }
    // Each message gets a new Add files dialog, so it lists only that message's uploads
    setAddFilesDialogKey(key => key + 1)
    return { message: trimmedMessage, attachments }
  }

  const clearSentMessage = useCallback(
    ({ message, attachments: sentAttachments }: OutgoingMessage) => {
      setText(current => (current.trim() === message ? '' : current))
      setAttachments(current =>
        current.filter(
          attachment =>
            !sentAttachments.some(
              sent => sent.fileHandleId === attachment.fileHandleId,
            ),
        ),
      )
    },
    [],
  )

  return {
    text,
    setText,
    attachments,
    removeAttachment: fileHandleId =>
      setAttachments(current =>
        current.filter(attachment => attachment.fileHandleId !== fileHandleId),
      ),
    canSend,
    canEditAttachments: !isBusy,
    prepareSend,
    clearSentMessage,
    openAddFilesDialog,
    uploadFiles: files => uploaderRef.current?.handleUploads(files),
    addFilesDialogKey,
    addFilesDialogProps: {
      ...addFilesDialogOptions,
      ref: uploaderRef,
      open: isAddFilesDialogOpen,
      onClose: () => setIsAddFilesDialogOpen(false),
      currentAttachmentCount: attachments.length,
      onAttachmentUploaded: attachment =>
        setAttachments(current => [...current, attachment]),
      onUploadStateChange: state => setIsUploading(state === 'UPLOADING'),
    },
  }
}
