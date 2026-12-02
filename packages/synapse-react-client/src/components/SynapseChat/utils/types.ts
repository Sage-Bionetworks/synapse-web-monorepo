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
