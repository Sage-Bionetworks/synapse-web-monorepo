import { ChatAttachmentPolicy } from './types'

/**
 * Attachment limits for a chat that sets none of its own. They match the backend, which accepts
 * these types and up to 20 attachments per agent session.
 */
export const DEFAULT_CHAT_ATTACHMENT_POLICY: ChatAttachmentPolicy = {
  maxAttachments: 20,
  maxFileSizeBytes: 100 * 1024 * 1024,
  acceptedContentTypes: [
    'application/pdf',
    'application/json',
    'text/plain',
    'text/csv',
    'text/tab-separated-values',
  ],
}
