import { FileSelectionErrorReason } from '@/components/file/upload/validateFileSelection'
import { ChatAttachmentPolicy } from './types'

const CONTENT_TYPE_LABELS: Record<string, string> = {
  'application/pdf': 'PDF',
  'text/plain': 'TXT',
  'text/csv': 'CSV',
  'application/json': 'JSON',
  'text/tab-separated-values': 'TSV',
}

/** A short label for an attachment's MIME type, e.g. "PDF". Unknown or missing types are "FILE". */
export function getContentTypeLabel(contentType?: string): string {
  if (!contentType) {
    return 'FILE'
  }
  return CONTENT_TYPE_LABELS[contentType] ?? 'FILE'
}

/** The file types a policy names to the user, e.g. "pdf, csv" */
export function getAllowedFileTypesLabel(policy: ChatAttachmentPolicy): string {
  const listedContentTypes =
    policy.listedContentTypes ?? policy.acceptedContentTypes
  return listedContentTypes
    .map(contentType => getContentTypeLabel(contentType).toLowerCase())
    .join(', ')
}

function getCountAndSizeLimitation(policy: ChatAttachmentPolicy): string {
  const maxFileSizeMb = Math.round(policy.maxFileSizeBytes / (1024 * 1024))
  return `${policy.maxAttachments} files maximum, up to ${maxFileSizeMb} MB per file`
}

function getFileTypeLimitation(policy: ChatAttachmentPolicy): string {
  return `Allowed file types: ${getAllowedFileTypesLabel(policy)}`
}

/** A policy's limits, as lines of text for the user */
export function getAttachmentLimitations(
  policy: ChatAttachmentPolicy,
): string[] {
  return [getCountAndSizeLimitation(policy), getFileTypeLimitation(policy)]
}

export type AttachmentErrorMessage = {
  title: string
  /** The limit that was broken */
  detail: string
}

const ATTACHMENT_ERROR_MESSAGES: Record<
  FileSelectionErrorReason,
  { title: string; getDetail: (policy: ChatAttachmentPolicy) => string }
> = {
  unsupportedType: {
    title: 'Invalid file format',
    getDetail: getFileTypeLimitation,
  },
  tooManyFiles: {
    title: 'Too many files',
    getDetail: getCountAndSizeLimitation,
  },
  fileTooLarge: {
    title: 'File is too large',
    getDetail: getCountAndSizeLimitation,
  },
}

/** What to tell the user when the files they chose break a policy's limits */
export function getAttachmentErrorMessage(
  reason: FileSelectionErrorReason,
  policy: ChatAttachmentPolicy,
): AttachmentErrorMessage {
  const { title, getDetail } = ATTACHMENT_ERROR_MESSAGES[reason]
  return { title, detail: getDetail(policy) }
}
