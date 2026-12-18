import pLimit from 'p-limit'

/** How many of a list's requests a crawler's page makes at once */
export const MAX_CONCURRENT_CRAWLER_REQUESTS = 8

/** An abort signal that aborts after `ms`, and the cancel that stops its timer once it isn't needed */
export function abortAfter(ms: number, message: string) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(new Error(message)), ms)
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timeout),
  }
}

/**
 * Resolves to `work`'s answer, or to `fallback` when it fails or once `signal` aborts, so a crawler's optional content
 * never holds up or sinks the page's metadata.
 */
export async function withinBudget<T>(
  signal: AbortSignal,
  work: () => Promise<T>,
  fallback: T,
): Promise<T> {
  if (signal.aborted) {
    return fallback
  }
  const { promise: ended, resolve } = Promise.withResolvers<T>()
  const onAbort = () => resolve(fallback)
  signal.addEventListener('abort', onAbort, { once: true })
  try {
    return await Promise.race([work(), ended])
  } catch {
    return fallback
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
}

/** The items `collect` gathered before it finished, failed, or `signal` aborted: a paged list keeps the pages it read. */
export async function collectWithinBudget<T>(
  signal: AbortSignal,
  collect: (items: T[]) => Promise<void>,
): Promise<T[]> {
  const items: T[] = []
  await withinBudget(signal, () => collect(items), undefined)
  return [...items]
}

/**
 * The answers of `work` for each item that it gave before `signal` aborted, in the items' order. At most
 * {@link MAX_CONCURRENT_CRAWLER_REQUESTS} items are worked on at once.
 */
export async function mapWithinBudget<I, T>(
  signal: AbortSignal,
  items: readonly I[],
  work: (item: I) => Promise<T | undefined>,
): Promise<T[]> {
  const limit = pLimit(MAX_CONCURRENT_CRAWLER_REQUESTS)
  const answers = await Promise.all(
    items.map(item =>
      withinBudget(
        signal,
        // An item still queued when the time is up starts no requests
        () => limit(() => (signal.aborted ? undefined : work(item))),
        undefined,
      ),
    ),
  )
  return answers.filter(answer => answer !== undefined)
}
