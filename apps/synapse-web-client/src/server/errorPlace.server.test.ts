import { decodeQueryComponent } from '../decodeQueryComponent'
import { getErrorPlacePath } from './errorPlace.server'

describe('getErrorPlacePath', () => {
  it('encodes the message so the Error place shows it as written', () => {
    const message = 'You lack READ access: syn123 & 100% "private"'

    const path = getErrorPlacePath(message)

    expect(path).toBe(
      '/Error:You+lack+READ+access%3A+syn123+%26+100%25+%22private%22',
    )
    expect(decodeQueryComponent(path.slice('/Error:'.length))).toBe(message)
  })
})
