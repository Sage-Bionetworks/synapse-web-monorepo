import { ReactNode } from 'react'

/**
 * A file the user has attached to an in-progress chat message, pending send. Only fully
 * uploaded files are represented here -- upload-in-progress state is shown by
 * BasicFileHandleUpload's own progress UI while the Add Files dialog is open (see decision to
 * render "completed uploads" as chips).
 */
export type ChatAttachment = {
  fileHandleId: string
  fileName: string
  contentType: string
  sizeBytes: number
}

/** Limits on the files a user can attach to one chat message */
export type ChatAttachmentPolicy = {
  maxAttachments: number
  maxFileSizeBytes: number
  /** MIME types the user may attach */
  acceptedContentTypes: readonly string[]
  /**
   * The accepted types named to the user, in the order they are listed. Defaults to all of
   * `acceptedContentTypes`.
   */
  listedContentTypes?: readonly string[]
}

/** A file of the message being written: attached, or still uploading */
export type ChatMessageFile = Pick<
  ChatAttachment,
  'fileName' | 'contentType' | 'sizeBytes'
>

/**
 * Advice about attachments from the context a chat is in, such as the grid its agent edits. Unlike
 * `ChatAttachmentPolicy`, it doesn't limit what the user can attach.
 */
export type ChatAttachmentAdvice = {
  /** Shown after the policy's limitations in the Add files dialog */
  notes: readonly string[]
  /**
   * A warning about the message's files, shown in the Add files dialog, or `undefined` for none.
   * It is asked again whenever the files or the advice change.
   */
  getWarning: (files: readonly ChatMessageFile[]) => string | undefined
}

/**
 * What a chat shows before its first message, so each chat can introduce its own agent. Every slot
 * is optional, and a slot that is not set is not shown.
 */
export type ChatEmptyState = {
  avatar?: ReactNode
  greeting?: string
  /** Tells the user what the agent can help with */
  orientationText?: string
  /**
   * Shows a widget that opens the Add files dialog. It is shown only while the chat allows
   * attachments and the message has room for more.
   */
  showUploadWidget?: boolean
  /** Shown as chips above the composer. Clicking a chip sends it as the user's message. */
  suggestedPrompts?: string[]
}
