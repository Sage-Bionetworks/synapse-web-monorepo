import { calculateFriendlyFileSize } from '@/utils/functions/calculateFriendlyFileSize'
import { MB } from '@/utils/SynapseConstants'
import { FileHandle } from '@sage-bionetworks/synapse-types'

/** Text previews show at most this many characters, followed by '...' */
export const MAX_PREVIEW_TEXT_LENGTH = 100_000
/** The bytes requested for a text preview: a UTF-8 character is at most 4 bytes */
export const MAX_PREVIEW_TEXT_BYTES = 4 * MAX_PREVIEW_TEXT_LENGTH
export const MAX_HTML_PREVIEW_SIZE = 30 * MB
export const MAX_TIFF_PREVIEW_SIZE = 10 * MB
/** TIFF images declaring more pixels are not decoded: a small file can declare an image too large for the browser */
export const MAX_TIFF_PREVIEW_PIXELS = 50_000_000
/** TIFF images whose declared size needs a larger decoding buffer are not decoded */
export const MAX_TIFF_PREVIEW_DECODED_BYTES = 256 * MB
export const PREVIEW_VIDEO_WIDTH = 320
export const PREVIEW_VIDEO_HEIGHT = 180
/** The height of the placeholder shown while a preview loads */
export const PREVIEW_PLACEHOLDER_HEIGHT = '200px'
/** How long a downloaded image stays cached once no preview shows it */
export const PREVIEW_IMAGE_GC_TIME_MS = 60_000

/** The text a preview shows: at most MAX_PREVIEW_TEXT_LENGTH characters, followed by '...' when the text is longer */
export function truncatePreviewText(text: string): string {
  return text.length > MAX_PREVIEW_TEXT_LENGTH
    ? `${text.substring(0, MAX_PREVIEW_TEXT_LENGTH)}...`
    : text
}

/** Whether a file is small enough to preview; a file of unknown size is not */
export function isWithinPreviewSizeLimit(
  fileHandle: FileHandle,
  maxSize: number,
): boolean {
  return fileHandle.contentSize != null && fileHandle.contentSize < maxSize
}

/** Shown instead of an HTML or notebook preview of a file over MAX_HTML_PREVIEW_SIZE */
export function getHtmlPreviewTooLargeText(contentSize: number | undefined) {
  return `The preview was not shown because the size (${calculateFriendlyFileSize(contentSize)}) exceeds the maximum preview size (${calculateFriendlyFileSize(MAX_HTML_PREVIEW_SIZE)})`
}
