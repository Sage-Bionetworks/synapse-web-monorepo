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
