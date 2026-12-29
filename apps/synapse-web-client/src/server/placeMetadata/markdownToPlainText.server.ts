import { synapseMarkdownIt } from 'synapse-react-client/components/Markdown/synapseMarkdownIt'
import { truncate } from '../../placeMetadata'

// Enough markdown for any shortened text: a short text parses only the start of a long wiki
const MAX_PARSED_MARKDOWN_LENGTH = 16_384

/** The parts of a markdown-it token that hold its text */
type MarkdownToken = {
  type: string
  content: string
  nesting: number
  block: boolean
  children: MarkdownToken[] | null
}

// A widget, e.g. `${image?fileName=a.png}`, renders content the markdown doesn't hold as text
const WIDGET_DEFINITION = /\$\{.*?\}/g

/** The text a reader sees in a block's tokens; HTML and widgets show no text of their own */
function collectText(tokens: MarkdownToken[], parts: string[]) {
  for (const token of tokens) {
    switch (token.type) {
      case 'inline':
        collectText(token.children ?? [], parts)
        break
      case 'text':
      case 'code_inline':
      case 'code_block':
      case 'fence':
        parts.push(token.content)
        break
      case 'softbreak':
      case 'hardbreak':
        parts.push(' ')
        break
      default:
        // Each block ends a run of text
        if (token.nesting === -1 && token.block) {
          parts.push(' ')
        }
    }
  }
}

/**
 * A Synapse wiki page's or forum message's markdown as one line of plain text, as SynapseWebClient described pages.
 * With `maxLength`, the text is shortened to it and only the markdown's start is read.
 */
export function markdownToPlainText(
  markdown: string,
  { maxLength }: { maxLength?: number } = {},
): string {
  const source =
    maxLength === undefined
      ? markdown
      : markdown.slice(0, MAX_PARSED_MARKDOWN_LENGTH)
  const tokens = synapseMarkdownIt.parse(
    source.replaceAll(WIDGET_DEFINITION, ''),
    {},
  )
  const parts: string[] = []
  collectText(tokens, parts)
  const text = parts.join('').replaceAll(/\s+/g, ' ').trim()
  return maxLength === undefined ? text : truncate(text, maxLength)
}
