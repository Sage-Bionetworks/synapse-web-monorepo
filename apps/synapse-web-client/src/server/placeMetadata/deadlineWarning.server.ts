/** Starts the server's warning that one of its own deadlines cut a Synapse or S3 read short */
export const DEADLINE_WARNING_PREFIX = '[place-metadata] '

/**
 * Warns that `subject` took longer than its deadline of `ms`, so a slow or stuck Synapse shows in the server's log.
 * A crawler's time running out is expected and isn't reported.
 */
export function warnDeadlineExceeded(subject: string, ms: number): void {
  console.warn(`${DEADLINE_WARNING_PREFIX}${subject} gave up after ${ms} ms`)
}
