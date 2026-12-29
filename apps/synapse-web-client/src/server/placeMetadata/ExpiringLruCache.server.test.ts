// @vitest-environment node
import { ExpiringLruCache } from './ExpiringLruCache.server'

const TTL_MS = 1_000
const MAX_ENTRIES = 2

function createCache() {
  let time = 0
  const cache = new ExpiringLruCache<string>(MAX_ENTRIES, TTL_MS, () => time)
  return {
    cache,
    advance: (ms: number) => {
      time += ms
    },
  }
}

describe('ExpiringLruCache', () => {
  it('returns a value until its time to live is up', () => {
    const { cache, advance } = createCache()
    cache.set('a', 'A')

    advance(TTL_MS - 1)
    expect(cache.get('a')).toBe('A')
    advance(1)
    expect(cache.get('a')).toBeUndefined()
  })

  it('drops the least recently set entry when full', () => {
    const { cache } = createCache()
    cache.set('a', 'A')
    cache.set('b', 'B')
    cache.set('c', 'C')

    expect(cache.get('a')).toBeUndefined()
    expect(cache.get('b')).toBe('B')
    expect(cache.get('c')).toBe('C')
  })

  it('counts a read as a use, so the entry read last survives', () => {
    const { cache } = createCache()
    cache.set('a', 'A')
    cache.set('b', 'B')
    cache.get('a')
    cache.set('c', 'C')

    expect(cache.get('a')).toBe('A')
    expect(cache.get('b')).toBeUndefined()
  })

  describe('getOrLoad', () => {
    it('shares one load among callers asking while it runs, then answers from the cache', async () => {
      const { cache } = createCache()
      const { promise, resolve } = Promise.withResolvers<string>()
      const load = vi.fn(() => promise)

      const first = cache.getOrLoad('a', load)
      const second = cache.getOrLoad('a', load)
      resolve('A')

      expect(await Promise.all([first, second])).toEqual(['A', 'A'])
      expect(await cache.getOrLoad('a', load)).toBe('A')
      expect(load).toHaveBeenCalledTimes(1)
    })

    it('caches nothing for a load that fails, so the next caller loads again', async () => {
      const { cache } = createCache()
      const failure = new Error('failed')

      await expect(
        cache.getOrLoad('a', () => Promise.reject(failure)),
      ).rejects.toBe(failure)
      expect(await cache.getOrLoad('a', () => Promise.resolve('A'))).toBe('A')
    })

    it('loads again once the value expires', async () => {
      const { cache, advance } = createCache()
      await cache.getOrLoad('a', () => Promise.resolve('old'))

      advance(TTL_MS)
      expect(await cache.getOrLoad('a', () => Promise.resolve('new'))).toBe(
        'new',
      )
    })
  })
})
