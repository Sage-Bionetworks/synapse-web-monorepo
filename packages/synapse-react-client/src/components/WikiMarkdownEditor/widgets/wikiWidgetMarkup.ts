/** A Synapse wiki widget: `${widgetType?key=value&key2=value2}` */
export type WikiWidgetDescriptor = {
  widgetType: string
  params: Record<string, string>
}

export type WikiWidgetLocation = {
  /** Index of the widget's opening `$` */
  start: number
  /** Index just past the widget's closing `}` */
  end: number
  descriptor: WikiWidgetDescriptor
}

const WIDGET_START = '${'
const WIDGET_END = '}'

// The characters SWC's WidgetEncodingUtil percent-encodes in a widget parameter value. Everything else,
// including spaces, `/`, `#`, `:` and non-ASCII characters, is written as is.
const ENCODED_VALUE_CHARACTERS = /[{}\-_.~*`'()[\];\n\r?&=+,$%|]/g

// markdown-it treats a backslash before ASCII punctuation as an escape, both when finding the
// widget's closing `}` and when removing the backslash before the renderer splits the parameters.
const ESCAPABLE_CHARACTER = /^[ \\!"#$%&'()*+,./:;<=>?@[\]^_`{|}~-]$/
const MARKDOWN_BACKSLASH_ESCAPE = /\\([ \\!"#$%&'()*+,./:;<=>?@[\]^_`{|}~-])/g

const PERCENT_ENCODED_RUN = /(?:%[0-9a-fA-F]{2})+/g

// SWC wrote parameter keys unencoded. A `}` would close the widget and a `\` would escape the character after it,
// so both are backslash-escaped, which the renderer removes before reading the key.
const KEY_ESCAPED_CHARACTERS = /[\\}]/g

/** Encodes a widget parameter value as SWC did; also used for values encoded once more inside another value. */
export function encodeWidgetValue(value: string): string {
  return value.replace(
    ENCODED_VALUE_CHARACTERS,
    character =>
      `%${character.codePointAt(0)?.toString(16).toUpperCase().padStart(2, '0')}`,
  )
}

/** Decodes a widget parameter value as the Synapse renderer does. */
export function decodeWidgetValue(value: string): string {
  try {
    // The Synapse renderer decodes values with decodeURIComponent, so the editor does too.
    return decodeURIComponent(value)
  } catch {
    // Hand-written markup may hold a stray `%`; keep it and decode the sequences that are valid.
    return value.replace(PERCENT_ENCODED_RUN, run => {
      try {
        return decodeURIComponent(run)
      } catch {
        return run
      }
    })
  }
}

/**
 * Writes a widget as markdown, encoding parameter values as SWC does and backslash-escaping the `\` and `}` that a
 * key may hold. Parameters are written in the order of `params`; a widget without parameters is written as
 * `${widgetType}`.
 */
export function toWidgetMarkup(descriptor: WikiWidgetDescriptor): string {
  const query = Object.entries(descriptor.params)
    .map(
      ([key, value]) =>
        `${key.replace(KEY_ESCAPED_CHARACTERS, String.raw`\$&`)}=${encodeWidgetValue(value)}`,
    )
    .join('&')
  const body = query
    ? `${descriptor.widgetType}?${query}`
    : descriptor.widgetType
  return `${WIDGET_START}${body}${WIDGET_END}`
}

/**
 * Reads one widget, `${…}`, into the type and parameters the Synapse markdown renderer would give it.
 * A parameter without `=` has an empty value. Returns null when `markup` is not exactly one widget.
 */
export function parseWidgetMarkup(markup: string): WikiWidgetDescriptor | null {
  if (
    !markup.startsWith(WIDGET_START) ||
    findWidgetClose(markup, 0) !== markup.length - WIDGET_END.length
  ) {
    return null
  }
  const inner = markup.slice(WIDGET_START.length, -WIDGET_END.length)
  const widgetText = inner.replace(MARKDOWN_BACKSLASH_ESCAPE, '$1')
  const questionIndex = widgetText.indexOf('?')
  const widgetType =
    questionIndex === -1 ? widgetText : widgetText.slice(0, questionIndex)
  if (!widgetType) {
    return null
  }
  const params: Record<string, string> = {}
  if (questionIndex !== -1) {
    for (const pair of widgetText.slice(questionIndex + 1).split('&')) {
      const [key, value = ''] = pair.split('=')
      if (key) {
        params[key] = decodeWidgetValue(value)
      }
    }
  }
  return { widgetType, params }
}

function isEscaped(markdown: string, index: number): boolean {
  let backslashes = 0
  for (let i = index - 1; i >= 0 && markdown[i] === '\\'; i--) {
    backslashes++
  }
  return backslashes % 2 === 1
}

function isParagraphBreak(markdown: string, newlineIndex: number): boolean {
  for (let i = newlineIndex + 1; i < markdown.length; i++) {
    const character = markdown[i]
    if (character === '\n') return true
    if (character !== ' ' && character !== '\t') return false
  }
  return false
}

/**
 * Index of the `}` closing a widget opened at `start`, or -1 if its paragraph ends first. Like
 * markdown-it, a backslash-escaped `}` does not close it.
 */
function findWidgetClose(markdown: string, start: number): number {
  for (let i = start + WIDGET_START.length; i < markdown.length; i++) {
    const character = markdown[i]
    if (character === WIDGET_END) return i
    if (character === '\\' && ESCAPABLE_CHARACTER.test(markdown[i + 1] ?? '')) {
      i++
    } else if (character === '\n' && isParagraphBreak(markdown, i)) {
      return -1
    }
  }
  return -1
}

/**
 * Finds the widget under the cursor. The cursor is on a widget from just before its `$` through
 * just after its `}`; between two adjacent widgets it is on the second. Widgets are found as the
 * Synapse renderer finds them: from an unescaped `${` to the next `}` in the same paragraph.
 */
export function findWidgetAt(
  markdown: string,
  cursor: number,
): WikiWidgetLocation | null {
  let searchFrom = 0
  let found: WikiWidgetLocation | null = null
  while (searchFrom <= cursor) {
    const start = markdown.indexOf(WIDGET_START, searchFrom)
    if (start === -1 || start > cursor) break
    const closeIndex = isEscaped(markdown, start)
      ? -1
      : findWidgetClose(markdown, start)
    if (closeIndex === -1) {
      searchFrom = start + 1
      continue
    }
    const end = closeIndex + WIDGET_END.length
    const descriptor = parseWidgetMarkup(markdown.slice(start, end))
    if (descriptor && cursor <= end) {
      // Keep looking: a widget starting exactly at the cursor takes precedence over one ending there.
      found = { start, end, descriptor }
    }
    // The renderer consumes `${…}` even when it holds no widget type, so nothing inside starts a widget.
    searchFrom = end
  }
  return found
}
