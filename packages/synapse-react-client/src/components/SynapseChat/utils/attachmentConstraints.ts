import { FileSelectionConstraints } from '@/components/file/upload/validateFileSelection'
import { ChatAttachmentPolicy } from './types'

/** The limits on the next files attached to a message that already has `currentAttachmentCount` */
export function getAttachmentConstraints(
  policy: ChatAttachmentPolicy,
  currentAttachmentCount: number,
): FileSelectionConstraints {
  return {
    acceptedContentTypes: policy.acceptedContentTypes,
    maxFileSizeBytes: policy.maxFileSizeBytes,
    maxFiles: policy.maxAttachments,
    currentFileCount: currentAttachmentCount,
  }
}
