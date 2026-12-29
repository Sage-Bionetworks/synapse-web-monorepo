/**
 * A value loaded once and refreshed in the background: the first call waits for the first load, which concurrent
 * callers share; later calls answer the last value at once, starting one refresh once `ttlMs` has passed since the last
 * load started. A load that fails keeps the last value, and the next call loads again.
 * @param load reads the value, given the last one (`undefined` before any)
 */
export function createRefreshingValue<T>(
  load: (lastValue: T | undefined) => Promise<T>,
  ttlMs: number,
  now: () => number = Date.now,
): () => Promise<T> {
  let lastValue: { value: T } | undefined
  let pending: Promise<T> | undefined
  let nextLoadAt = -Infinity

  function startLoad(): Promise<T> {
    nextLoadAt = now() + ttlMs
    const loading = load(lastValue?.value)
      .then(value => {
        lastValue = { value }
        return value
      })
      .catch((error: unknown) => {
        nextLoadAt = -Infinity
        throw error
      })
      .finally(() => {
        pending = undefined
      })
    pending = loading
    return loading
  }

  return () => {
    if (!pending && now() >= nextLoadAt) {
      startLoad()
    }
    if (!lastValue) {
      return pending ?? startLoad()
    }
    // A failed refresh is answered by the last value; the rejection is not the caller's
    pending?.catch(() => undefined)
    return Promise.resolve(lastValue.value)
  }
}
