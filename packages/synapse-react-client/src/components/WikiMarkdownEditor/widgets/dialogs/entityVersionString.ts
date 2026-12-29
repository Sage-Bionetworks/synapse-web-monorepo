import { javaNumberFormatError } from './wikiWidgetValidators'

/** An entity, optionally at a version, as SynapseWebClient's widget editors referred to it. */
export type EntityVersionReference = {
  targetId: string
  targetVersionNumber?: number
}

const VERSION_DELIMITER = '/version/'

/** `syn123/version/4`, or `syn123` when there is no version. */
export function createEntityVersionString(
  reference: EntityVersionReference,
): string {
  return reference.targetVersionNumber == null
    ? reference.targetId
    : `${reference.targetId}${VERSION_DELIMITER}${reference.targetVersionNumber}`
}

// Java's String.split, which drops trailing empty strings, so that values read back as SynapseWebClient read them.
function javaSplit(text: string, delimiter: string): string[] {
  if (text === '') {
    return ['']
  }
  const parts = text.split(delimiter)
  while (parts.length > 0 && parts.at(-1) === '') {
    parts.pop()
  }
  return parts
}

/**
 * Reads `syn123/version/4`, or the older `syn123.4`. A version that is not a number is ignored.
 * Returns null when there is nothing to read.
 */
export function parseEntityVersionString(
  text: string,
): EntityVersionReference | null {
  let parts = javaSplit(text, VERSION_DELIMITER)
  if (parts.length === 1) {
    parts = javaSplit(text, '.')
  }
  if (parts.length === 0) {
    return null
  }
  const [targetId, version] = parts
  if (version === undefined || javaNumberFormatError(version, 'long')) {
    return { targetId }
  }
  return { targetId, targetVersionNumber: Number(version) }
}
