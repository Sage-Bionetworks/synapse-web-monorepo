import { parseBooleanResult } from './parseBooleanResult'

describe('parseBooleanResult', () => {
  it.each([
    [{ result: true }, true],
    [{ result: false }, false],
    [{ result: 'true' }, true],
    [true, true],
    [false, false],
    ['true', true],
    ['false', false],
    [null, false],
    [undefined, false],
    [{}, false],
  ])('reads %j as %s', (response, expected) => {
    expect(parseBooleanResult(response)).toBe(expected)
  })
})
