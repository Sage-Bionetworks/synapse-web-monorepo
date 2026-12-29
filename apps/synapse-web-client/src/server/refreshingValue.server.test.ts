// @vitest-environment node
import { createRefreshingValue } from './refreshingValue.server'

const TTL_MS = 1_000

function setUp() {
  let time = 0
  const load = vi.fn<(lastValue: string | undefined) => Promise<string>>()
  const get = createRefreshingValue(load, TTL_MS, () => time)
  return {
    load,
    get,
    advance: (ms: number) => {
      time += ms
    },
  }
}

describe('createRefreshingValue', () => {
  it('shares the first load among callers, then answers its value until the time to live is up', async () => {
    const { load, get, advance } = setUp()
    load.mockResolvedValue('first')

    expect(await Promise.all([get(), get()])).toEqual(['first', 'first'])
    advance(TTL_MS - 1)
    expect(await get()).toBe('first')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('answers the last value at once while one refresh runs, then the refreshed value', async () => {
    const { load, get, advance } = setUp()
    load.mockResolvedValueOnce('first')
    await get()
    const refresh = Promise.withResolvers<string>()
    load.mockReturnValueOnce(refresh.promise)

    advance(TTL_MS)
    expect(await get()).toBe('first')
    expect(await get()).toBe('first')
    expect(load).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenLastCalledWith('first')

    refresh.resolve('second')
    await vi.waitFor(async () => expect(await get()).toBe('second'))
  })

  it('keeps the last value when a refresh fails, and loads again on the next call', async () => {
    const { load, get, advance } = setUp()
    load.mockResolvedValueOnce('first')
    await get()
    load.mockRejectedValueOnce(new Error('refresh failed'))
    load.mockResolvedValueOnce('second')

    advance(TTL_MS)
    expect(await get()).toBe('first')
    // Once the refresh has failed, the next call loads again
    await vi.waitFor(async () => {
      expect(await get()).toBe('first')
      expect(load).toHaveBeenCalledTimes(3)
    })
    await vi.waitFor(async () => expect(await get()).toBe('second'))
  })

  it('rejects while no load has succeeded, and loads again on the next call', async () => {
    const { load, get } = setUp()
    const failure = new Error('first load failed')
    load.mockRejectedValueOnce(failure)

    await expect(get()).rejects.toBe(failure)
    load.mockResolvedValueOnce('first')
    expect(await get()).toBe('first')
  })
})
