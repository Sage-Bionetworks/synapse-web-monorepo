export type FileSelectionConstraints = {
  /**
   * If provided, files whose `type` is not included in this list will be rejected.
   */
  acceptedContentTypes?: readonly string[]
  /**
   * If provided, files larger than this will be rejected.
   */
  maxFileSizeBytes?: number
  /**
   * If provided, the total number of files (this selection plus `currentFileCount`) may not exceed this value.
   */
  maxFiles?: number
  /**
   * The number of files already selected/uploaded prior to this selection. Used with `maxFiles`.
   * @default 0
   */
  currentFileCount?: number
}

/** The constraint a file selection breaks */
export type FileSelectionErrorReason =
  | 'tooManyFiles'
  | 'fileTooLarge'
  | 'unsupportedType'

export type FileSelectionError = {
  reason: FileSelectionErrorReason
  /** A description of the violation that callers can show as-is */
  message: string
}

/**
 * A file to validate. Only some of a file may be known, such as while it is dragged from the
 * desktop, before the browser exposes its name or size; a check of a missing part passes.
 */
export type FileSelectionItem = Partial<Pick<File, 'name' | 'type' | 'size'>>

function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`
}

/**
 * Validates a file selection against the given constraints, returning the first violation
 * encountered, or null if the selection is valid. The file count is checked first, then size, then
 * type.
 */
export function validateFileSelection(
  files: readonly FileSelectionItem[],
  constraints: FileSelectionConstraints,
): FileSelectionError | null {
  const {
    acceptedContentTypes,
    maxFileSizeBytes,
    maxFiles,
    currentFileCount = 0,
  } = constraints

  if (maxFiles != null && currentFileCount + files.length > maxFiles) {
    return {
      reason: 'tooManyFiles',
      message: `You can attach up to ${maxFiles} files.`,
    }
  }

  if (
    maxFileSizeBytes != null &&
    files.some(file => file.size != null && file.size > maxFileSizeBytes)
  ) {
    return {
      reason: 'fileTooLarge',
      message: `Each file must be ${formatMegabytes(maxFileSizeBytes)} or less.`,
    }
  }

  if (acceptedContentTypes != null) {
    const unsupportedFiles = files.filter(
      file => file.type != null && !acceptedContentTypes.includes(file.type),
    )
    if (unsupportedFiles.length > 0) {
      return {
        reason: 'unsupportedType',
        message: `Unsupported file type: ${unsupportedFiles
          .map(file => file.name ?? file.type)
          .join(', ')}.`,
      }
    }
  }

  return null
}
