import { describe, expect, it } from 'vitest'
import {
  isSynapseIdText,
  isValidWikiWidgetName,
  isValidWikiWidgetUrl,
  javaNumberFormatError,
} from './wikiWidgetValidators'

describe('wikiWidgetValidators', () => {
  it.each([
    ['https://example.com', true],
    ['ftp://example.com/a', true],
    ['/Home', true],
    ['http://', false],
    ['example.com', false],
    ['', false],
    ['   ', false],
    ['see\nhttps://example.com', true],
  ])('isValidWikiWidgetUrl(%j) is %s', (url, valid) => {
    expect(isValidWikiWidgetUrl(url)).toBe(valid)
  })

  it.each([
    ['Join the team (2.0), +more-', true],
    ["Bob's", false],
    ['a&b', false],
    ['é', false],
    [' ', false],
    ['', false],
  ])('isValidWikiWidgetName(%j) is %s', (name, valid) => {
    expect(isValidWikiWidgetName(name)).toBe(valid)
  })

  it.each([
    ['syn123', true],
    [' SYN123.4 ', true],
    ['123', true],
    ['syn', false],
    ['syn123.', false],
  ])('isSynapseIdText(%j) is %s', (text, valid) => {
    expect(isSynapseIdText(text)).toBe(valid)
  })

  it.each([
    ['42', 'int', undefined],
    ['-2147483648', 'int', undefined],
    ['+7', 'int', undefined],
    ['2147483648', 'int', 'For input string: "2147483648"'],
    ['2147483648', 'long', undefined],
    ['9223372036854775808', 'long', 'For input string: "9223372036854775808"'],
    [' 1', 'int', 'For input string: " 1"'],
    ['abc', 'int', 'For input string: "abc"'],
    ['', 'long', 'For input string: ""'],
  ] as const)('javaNumberFormatError(%j, %s) is %j', (text, kind, error) => {
    expect(javaNumberFormatError(text, kind)).toBe(error)
  })
})
