import { describe, expect, it } from 'vitest'
import {
  createEntityVersionString,
  parseEntityVersionString,
} from './entityVersionString'

describe('entity version strings', () => {
  it('writes /version/ only when there is a version', () => {
    expect(
      createEntityVersionString({ targetId: 'syn1', targetVersionNumber: 4 }),
    ).toBe('syn1/version/4')
    expect(createEntityVersionString({ targetId: 'syn1' })).toBe('syn1')
  })

  it.each([
    ['syn1/version/4', { targetId: 'syn1', targetVersionNumber: 4 }],
    ['syn1.4', { targetId: 'syn1', targetVersionNumber: 4 }],
    ['syn1', { targetId: 'syn1' }],
    ['syn1/version/', { targetId: 'syn1/version/' }],
    ['syn1/version/latest', { targetId: 'syn1' }],
    ['', { targetId: '' }],
  ])('reads "%s"', (text, expected) => {
    expect(parseEntityVersionString(text)).toEqual(expected)
  })

  it('reads nothing from a string of delimiters', () => {
    expect(parseEntityVersionString('.')).toBeNull()
  })
})
