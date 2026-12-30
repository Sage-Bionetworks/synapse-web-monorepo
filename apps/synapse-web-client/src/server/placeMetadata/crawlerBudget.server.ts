/** An abort signal that aborts after `ms`, and the cancel that stops its timer once it isn't needed */
export function abortAfter(ms: number, message: string) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(new Error(message)), ms)
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timeout),
  }
}
