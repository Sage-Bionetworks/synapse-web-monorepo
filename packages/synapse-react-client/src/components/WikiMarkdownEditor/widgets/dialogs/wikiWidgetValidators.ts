// The validators SynapseWebClient's widget editors used, so the React dialogs accept exactly the
// values the GWT dialogs accepted.

// `m` as in SynapseWebClient: `^` may match at any line start, and a prefix match is enough.
const VALID_URL =
  /^(https?|ftp|file):\/\/[-a-zA-Z0-9+&@#/%?=~_|!:,.;]*[-a-zA-Z0-9+&@#/%=~_|]/m

// SynapseWebClient took the first match of this pattern and required it to be the whole name.
const VALID_WIDGET_NAME = /^[a-zA-Z0-9,. \-+()]+/m

const SYNAPSE_ID = /^\s*(syn)?\d+(\.(\d)+)?\s*$/i

/** True for a relative URL (starting with `/`) or an http(s), ftp or file URL. False when blank. */
export function isValidWikiWidgetUrl(url: string): boolean {
  if (url.trim().length === 0) {
    return false
  }
  return url.startsWith('/') || VALID_URL.test(url)
}

/** True when `name` is non-blank and has only letters, digits, spaces and `.,-+()`. */
export function isValidWikiWidgetName(name: string): boolean {
  if (name.trim().length === 0) {
    return false
  }
  return VALID_WIDGET_NAME.exec(name)?.[0] === name
}

/** True for a Synapse ID, with or without the `syn` prefix and with an optional `.version`. */
export function isSynapseIdText(text: string): boolean {
  return SYNAPSE_ID.test(text)
}

/** True when `text` is present and not blank, as SynapseWebClient's `DisplayUtils.isDefined` */
export function isDefined(text: string | undefined): text is string {
  return text !== undefined && text.trim().length > 0
}

/** Java's `Boolean.parseBoolean`, which SynapseWebClient used to read widget params */
export function parseJavaBoolean(value: string | undefined): boolean {
  return value?.toLowerCase() === 'true'
}

/** `params[key]` read with `parseJavaBoolean`, or `defaultValue` when the param is absent */
export function readJavaBoolean(
  params: Record<string, string> | undefined,
  key: string,
  defaultValue: boolean,
): boolean {
  const value = params?.[key]
  return value === undefined ? defaultValue : parseJavaBoolean(value)
}

const JAVA_INTEGER = /^[+-]?\d+$/

const JAVA_INTEGER_RANGES = {
  int: { min: -(2n ** 31n), max: 2n ** 31n - 1n },
  long: { min: -(2n ** 63n), max: 2n ** 63n - 1n },
} as const

/**
 * The message Java's `Integer.parseInt` (`int`) or `Long.parseLong` (`long`) fails with for `text`
 * (`For input string: "<text>"`), or undefined when it parses. Like Java, surrounding whitespace is invalid.
 */
export function javaNumberFormatError(
  text: string,
  kind: 'int' | 'long',
): string | undefined {
  const { min, max } = JAVA_INTEGER_RANGES[kind]
  if (JAVA_INTEGER.test(text)) {
    const value = BigInt(text)
    if (value >= min && value <= max) {
      return undefined
    }
  }
  return `For input string: "${text}"`
}
