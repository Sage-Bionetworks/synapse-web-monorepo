import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import {
  formatApproximateCount,
  isPostProcessingApplied,
} from './aggregateCountUtils'

/**
 * Formats a QueryResultBundle's `queryCount` for display. A count obscured for an aggregate-only read or an aggregate
 * data preview shows as approximate, e.g. `≈ 1,200`; an exact count shows as-is.
 *
 * @returns the formatted count, or undefined when the bundle has no `queryCount`
 */
export function formatQueryCount(
  bundle: Pick<QueryResultBundle, 'queryCount' | 'aggregateResultSummary'>,
): string | undefined {
  const { queryCount } = bundle
  if (queryCount === undefined) {
    return undefined
  }
  return isPostProcessingApplied(bundle)
    ? formatApproximateCount(queryCount)
    : queryCount.toLocaleString()
}
