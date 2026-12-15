import { calculateFriendlyFileSize } from '@/utils/functions/calculateFriendlyFileSize'
import { MB } from '@/utils/SynapseConstants'
import { FileHandle } from '@sage-bionetworks/synapse-types'

export const MAX_HTML_PREVIEW_SIZE = 30 * MB

/** Whether a file is small enough to preview; a file of unknown size is not */
export function isWithinPreviewSizeLimit(
  fileHandle: FileHandle,
  maxSize: number,
): boolean {
  return fileHandle.contentSize != null && fileHandle.contentSize < maxSize
}

/** Shown instead of an HTML preview of a file over MAX_HTML_PREVIEW_SIZE */
export function getHtmlPreviewTooLargeText(contentSize: number | undefined) {
  return `The preview was not shown because the size (${calculateFriendlyFileSize(contentSize)}) exceeds the maximum preview size (${calculateFriendlyFileSize(MAX_HTML_PREVIEW_SIZE)})`
}
