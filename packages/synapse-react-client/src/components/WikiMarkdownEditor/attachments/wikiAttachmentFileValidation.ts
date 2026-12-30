import { IMAGE_CONTENT_TYPES } from '@/components/FilePreview/PreviewUtils'

/** Synapse accepts a file name for an attachment only if it is a valid entity name */
export const VALID_ATTACHMENT_FILE_NAME_PATTERN = /^[a-zA-Z0-9,_. \-+()']+$/

export const INVALID_ATTACHMENT_FILE_NAME_MESSAGE =
  'Names may only contain letters, numbers, spaces, underscores, hyphens, periods, plus signs, and parentheses.'

export const INVALID_IMAGE_FILE_TYPE_MESSAGE =
  'The file selected is not recognized as an image file type. Please convert to PNG, JPEG, GIF, or SVG and try again.'

/**
 * Checks that a file is an image a wiki can display, by its content type or, when the browser reports none, by its
 * extension.
 * @returns an error message, or undefined when the file is a recognized image
 */
export function validateWikiImageFile(file: File): string | undefined {
  const contentType =
    file.type || `image/${file.name.slice(file.name.lastIndexOf('.') + 1)}`
  return IMAGE_CONTENT_TYPES.includes(contentType.toLowerCase())
    ? undefined
    : INVALID_IMAGE_FILE_TYPE_MESSAGE
}
