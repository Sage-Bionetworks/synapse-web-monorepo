import MarkdownSynapse from '@/components/Markdown/MarkdownSynapse'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  findWidgetAt,
  parseWidgetMarkup,
  toWidgetMarkup,
  WikiWidgetDescriptor,
} from './wikiWidgetMarkup'

// The renderer passes every widget the params it split from the markup, whatever the widget type.
type RenderedWidgetProps = {
  widgetType: string
  widgetParamsMapped: Record<string, string>
}

const renderedWidgets = vi.hoisted(() => [] as RenderedWidgetProps[])

vi.mock('@/components/Markdown/MarkdownWidget', () => ({
  default: (props: RenderedWidgetProps) => {
    renderedWidgets.push(props)
    return null
  },
}))

/** The widgets the Synapse markdown renderer finds in `markdown`, with the params it decodes. */
function renderWidgets(markdown: string): WikiWidgetDescriptor[] {
  renderedWidgets.length = 0
  render(createElement(MarkdownSynapse, { markdown }), {
    wrapper: createWrapper(),
  })
  return renderedWidgets.map(({ widgetType, widgetParamsMapped }) => ({
    widgetType,
    params: widgetParamsMapped,
  }))
}

// SWC WidgetEncodingUtil's encoding table
const SWC_ENCODED_CHARACTERS: [string, string][] = [
  ['{', '%7B'],
  ['}', '%7D'],
  ['-', '%2D'],
  ['_', '%5F'],
  ['.', '%2E'],
  ['~', '%7E'],
  ['*', '%2A'],
  ['`', '%60'],
  ["'", '%27'],
  ['(', '%28'],
  [')', '%29'],
  ['[', '%5B'],
  [']', '%5D'],
  [';', '%3B'],
  ['\n', '%0A'],
  ['\r', '%0D'],
  ['?', '%3F'],
  ['&', '%26'],
  ['=', '%3D'],
  ['+', '%2B'],
  [',', '%2C'],
  ['$', '%24'],
  ['%', '%25'],
  ['|', '%7C'],
]

const UNENCODED_VALUES = [
  'with spaces',
  'a/b',
  '#anchor',
  'https://x',
  'wow!',
  'café',
  '日本語',
  '🧬',
  '"quoted"',
  '<b>',
  '@user',
  String.raw`back\slash`,
]

const NASTY_VALUE = `a&b=c?d}e%f g.h-i_j(k)[l]{m}$n|o+p,q;r'*~\`日本 🧬/#:!`

describe('toWidgetMarkup', () => {
  it('writes a widget without params as ${type}', () => {
    expect(toWidgetMarkup({ widgetType: 'toc', params: {} })).toBe('${toc}')
  })

  it('writes params in the order given, joined by &', () => {
    expect(
      toWidgetMarkup({
        widgetType: 'image',
        params: { synapseId: 'syn123', align: 'None', scale: '100' },
      }),
    ).toBe('${image?synapseId=syn123&align=None&scale=100}')
  })

  it('writes an empty value as key=', () => {
    expect(
      toWidgetMarkup({
        widgetType: 'buttonlink',
        params: { text: '', url: 'x' },
      }),
    ).toBe('${buttonlink?text=&url=x}')
  })

  it.each(SWC_ENCODED_CHARACTERS)(
    'encodes %j as %s, as SWC does',
    (character, encoded) => {
      expect(
        toWidgetMarkup({
          widgetType: 'w',
          params: { k: `x${character}y${character}` },
        }),
      ).toBe(`\${w?k=x${encoded}y${encoded}}`)
    },
  )

  it.each(UNENCODED_VALUES)(
    'writes %j without encoding, as SWC does',
    value => {
      expect(toWidgetMarkup({ widgetType: 'w', params: { k: value } })).toBe(
        `\${w?k=${value}}`,
      )
    },
  )

  it('matches SWC output for a typical image widget', () => {
    expect(
      toWidgetMarkup({
        widgetType: 'image',
        params: { fileName: 'my-file (v2).png', align: 'None' },
      }),
    ).toBe('${image?fileName=my%2Dfile %28v2%29%2Epng&align=None}')
  })

  it(String.raw`backslash-escapes a } or \ in a key`, () => {
    expect(
      toWidgetMarkup({ widgetType: 'w', params: { 'a}b': '1', 'c\\d': '2' } }),
    ).toBe('${w?a\\}b=1&c\\\\d=2}')
  })
})

describe('parseWidgetMarkup', () => {
  it('reads a widget without params', () => {
    expect(parseWidgetMarkup('${toc}')).toEqual({
      widgetType: 'toc',
      params: {},
    })
  })

  it('reads a widget with a trailing ? as having no params', () => {
    expect(parseWidgetMarkup('${toc?}')).toEqual({
      widgetType: 'toc',
      params: {},
    })
  })

  it('reads params in markup order', () => {
    const descriptor = parseWidgetMarkup('${image?synapseId=syn1&align=None}')
    expect(descriptor).toEqual({
      widgetType: 'image',
      params: { synapseId: 'syn1', align: 'None' },
    })
    expect(Object.keys(descriptor!.params)).toEqual(['synapseId', 'align'])
  })

  it('reads a key without = and an empty value as empty strings', () => {
    expect(parseWidgetMarkup('${w?a&b=&c=1}')).toEqual({
      widgetType: 'w',
      params: { a: '', b: '', c: '1' },
    })
  })

  it('ignores empty pairs', () => {
    expect(parseWidgetMarkup('${w?a=1&&b=2&}')).toEqual({
      widgetType: 'w',
      params: { a: '1', b: '2' },
    })
  })

  it.each(SWC_ENCODED_CHARACTERS)(
    'decodes %j from %s',
    (character, encoded) => {
      expect(parseWidgetMarkup(`\${w?k=x${encoded}y}`)?.params.k).toBe(
        `x${character}y`,
      )
    },
  )

  it('decodes characters SWC decodes but does not encode', () => {
    expect(parseWidgetMarkup('${w?k=%2F%23%3A%21}')?.params.k).toBe('/#:!')
  })

  it('decodes any percent-encoding, as the renderer does', () => {
    expect(parseWidgetMarkup('${w?k=a%20b%C3%A9}')?.params.k).toBe('a bé')
  })

  it('keeps a malformed percent sign and decodes the rest', () => {
    expect(parseWidgetMarkup('${w?k=100% of a%20b}')?.params.k).toBe(
      '100% of a b',
    )
  })

  it('removes markdown backslash escapes, as the renderer does', () => {
    expect(parseWidgetMarkup('${w?k=a\\_b\\}c}')).toEqual({
      widgetType: 'w',
      params: { k: 'a_b}c' },
    })
  })

  it.each([
    '',
    'toc',
    '${toc',
    'toc}',
    '${}',
    '${?k=v}',
    ' ${toc}',
    '${toc} ',
    '${a}b}',
    '${a}${b}',
  ])('returns null for %j, which is not exactly one widget', markup => {
    expect(parseWidgetMarkup(markup)).toBeNull()
  })

  describe('round trip', () => {
    it.each([
      ...SWC_ENCODED_CHARACTERS.map(([character]) => character),
      ...UNENCODED_VALUES,
      '',
      NASTY_VALUE,
      '%7D already encoded',
    ])('reads back %j as written', value => {
      const descriptor = {
        widgetType: 'w',
        params: { first: value, second: 'after' },
      }
      expect(parseWidgetMarkup(toWidgetMarkup(descriptor))).toEqual(descriptor)
    })

    it.each(['a}b', String.raw`c\d`, String.raw`e\}`, '\\'])(
      'reads back the key %j as written',
      key => {
        const descriptor = {
          widgetType: 'w',
          params: { [key]: 'value', second: 'after' },
        }
        const markup = toWidgetMarkup(descriptor)
        expect(parseWidgetMarkup(markup)).toEqual(descriptor)
        expect(findWidgetAt(`x ${markup} y`, 2)).toMatchObject({
          start: 2,
          end: 2 + markup.length,
        })
      },
    )
  })
})

describe('the Synapse markdown renderer', () => {
  beforeEach(() => {
    renderedWidgets.length = 0
  })

  it.each<WikiWidgetDescriptor>([
    { widgetType: 'toc', params: {} },
    {
      widgetType: 'image',
      params: { fileName: 'my-file (v2).png', align: 'None' },
    },
    {
      widgetType: 'buttonlink',
      params: { text: NASTY_VALUE, url: 'https://x.org/a?b=c&d=e#f' },
    },
    { widgetType: 'badge', params: { alias: 'café 日本' } },
    { widgetType: 'w', params: { 'a}b': '1', 'c\\d': '2' } },
  ])('renders the widget the editor writes for %j', descriptor => {
    expect(renderWidgets(`Before ${toWidgetMarkup(descriptor)} after`)).toEqual(
      [descriptor],
    )
  })

  it.each(['${w?k=a\\_b\\}c&m=x%20y}', '${w?k=a&flag}', '${w?k=%2F%23}'])(
    'renders %j with the params the editor reads',
    markup => {
      // A param without = renders as the string "undefined", so compare only params that have one
      const rendered = renderWidgets(markup)
      const parsed = parseWidgetMarkup(markup)!
      expect(rendered).toHaveLength(1)
      expect(rendered[0].widgetType).toBe(parsed.widgetType)
      for (const [key, value] of Object.entries(rendered[0].params)) {
        expect(parsed.params[key]).toBe(value === 'undefined' ? '' : value)
      }
    },
  )
})

describe('findWidgetAt', () => {
  const text = 'Intro ${toc} outro'
  const tocStart = text.indexOf('$')
  const tocEnd = text.indexOf('}') + 1
  const toc = {
    start: tocStart,
    end: tocEnd,
    descriptor: { widgetType: 'toc', params: {} },
  }

  it('finds the widget when the cursor is just before its $', () => {
    expect(findWidgetAt(text, tocStart)).toEqual(toc)
  })

  it.each([1, 2, 5])(
    'finds the widget when the cursor is %i inside it',
    offset => {
      expect(findWidgetAt(text, tocStart + offset)).toEqual(toc)
    },
  )

  it('finds the widget when the cursor is just after its }', () => {
    expect(findWidgetAt(text, tocEnd)).toEqual(toc)
  })

  it.each([0, tocStart - 1, tocEnd + 1, text.length, text.length + 5, -1])(
    'finds nothing when the cursor is at %i, outside the widget',
    cursor => {
      expect(findWidgetAt(text, cursor)).toBeNull()
    },
  )

  it('returns the widget params', () => {
    const markdown = 'x ${image?synapseId=syn1&align=None} y'
    expect(findWidgetAt(markdown, 10)).toEqual({
      start: 2,
      end: markdown.length - 2,
      descriptor: {
        widgetType: 'image',
        params: { synapseId: 'syn1', align: 'None' },
      },
    })
  })

  describe('adjacent widgets', () => {
    const markdown = '${a}${b?k=v}'
    const a = { start: 0, end: 4, descriptor: { widgetType: 'a', params: {} } }
    const b = {
      start: 4,
      end: markdown.length,
      descriptor: { widgetType: 'b', params: { k: 'v' } },
    }

    it.each([
      [0, a],
      [2, a],
      [4, b],
      [6, b],
      [markdown.length, b],
    ])('at %i finds the right widget', (cursor, expected) => {
      expect(findWidgetAt(markdown, cursor)).toEqual(expected)
    })
  })

  it('ignores braces in the surrounding text', () => {
    const markdown = '{{x}} {y ${toc} } {z}'
    const start = markdown.indexOf('$')
    expect(findWidgetAt(markdown, start + 3)).toEqual({
      start,
      end: start + 6,
      descriptor: { widgetType: 'toc', params: {} },
    })
    expect(findWidgetAt(markdown, 2)).toBeNull()
    expect(findWidgetAt(markdown, markdown.length - 1)).toBeNull()
  })

  it('ends a widget at its first }, as the renderer does', () => {
    const markdown = '${a ${b} c}'
    expect(findWidgetAt(markdown, 6)).toEqual({
      start: 0,
      end: 8,
      descriptor: { widgetType: 'a ${b', params: {} },
    })
    expect(findWidgetAt(markdown, 10)).toBeNull()
  })

  it('does not end a widget at a backslash-escaped }', () => {
    const markdown = '${w?k=a\\}b} c'
    expect(findWidgetAt(markdown, 2)).toEqual({
      start: 0,
      end: 11,
      descriptor: { widgetType: 'w', params: { k: 'a}b' } },
    })
  })

  it('extends a widget missing its own } to the next }', () => {
    const markdown = 'cost ${5 and ${toc}'
    expect(findWidgetAt(markdown, 6)).toEqual({
      start: 5,
      end: markdown.length,
      descriptor: { widgetType: '5 and ${toc', params: {} },
    })
  })

  it('finds a later widget after an unclosed ${ in an earlier paragraph', () => {
    const markdown = 'cost ${5\n\n${toc}'
    expect(findWidgetAt(markdown, 6)).toBeNull()
    expect(findWidgetAt(markdown, markdown.length - 1)).toEqual({
      start: 10,
      end: markdown.length,
      descriptor: { widgetType: 'toc', params: {} },
    })
  })

  it('finds a widget that spans a line break within a paragraph', () => {
    expect(findWidgetAt('${w?k=a\nb}', 3)?.descriptor).toEqual({
      widgetType: 'w',
      params: { k: 'a\nb' },
    })
  })

  it('does not find a widget that spans a blank line', () => {
    expect(findWidgetAt('${w?k=a\n  \nb}', 3)).toBeNull()
  })

  it('does not find a widget whose $ is backslash-escaped', () => {
    expect(findWidgetAt('\\${toc}', 3)).toBeNull()
  })

  it('finds a widget after an escaped backslash', () => {
    expect(findWidgetAt('\\\\${toc}', 4)?.descriptor.widgetType).toBe('toc')
  })

  it('does not find an empty ${}', () => {
    expect(findWidgetAt('a ${} b', 3)).toBeNull()
  })
})
