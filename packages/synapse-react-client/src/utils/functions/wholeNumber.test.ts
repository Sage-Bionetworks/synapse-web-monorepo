import { getWholeNumberBoundsMessage, isWholeNumberWithin } from './wholeNumber'

describe('isWholeNumberWithin', () => {
  it.each<[string, boolean]>([
    ['60', true],
    ['3600', true],
    [' 600 ', true],
    ['59', false],
    ['3601', false],
    ['', false],
    ['  ', false],
    ['90.5', false],
    ['1e3', true],
    ['an hour', false],
  ])('%j within 60 to 3600 -> %s', (value, expected) => {
    // call under test
    expect(isWholeNumberWithin(value, { min: 60, max: 3600 })).toBe(expected)
  })

  it.each<[string, boolean]>([
    ['60', true],
    [String(Number.MAX_SAFE_INTEGER), true],
    ['9007199254740993', false],
    ['1e20', false],
  ])('%j of at least 60 -> %s', (value, expected) => {
    // call under test
    expect(isWholeNumberWithin(value, { min: 60 })).toBe(expected)
  })
})

describe('getWholeNumberBoundsMessage', () => {
  it.each([
    [{ min: 600, max: 86400 }, 'Must be a whole number from 600 to 86400'],
    [{ min: 3600 }, 'Must be a whole number of at least 3600'],
  ])('describes %j', (bounds, message) => {
    // call under test
    expect(getWholeNumberBoundsMessage(bounds)).toBe(message)
  })
})
