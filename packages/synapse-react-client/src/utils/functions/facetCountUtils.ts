import {
  AggregateCountDisplayOptions,
  formatProtectedCount,
  isPostProcessingApplied,
} from './aggregateCountUtils'
import {
  EnumerationFacet,
  isSuppressedFacetValueCount,
} from './enumerationFacet'

/**
 * Formats a facet value's count for display, as {@link formatProtectedCount} does:
 * - a suppressed count shows as below k, e.g. `< 20`
 * - a rounded count (a facet with `binSize` > 1) shows as its bin's range, e.g. `1,200–1,204`
 * - a noised count (post-processed, not binned) shows as approximate, e.g. `≈ 1,202`
 * - an exact count, including one rounded to a bin size of 1, shows as-is
 *
 * @param count the facet value's count (the bin midpoint for a binned facet; see `getEnumerationFacet`)
 * @param facet the facet that the value belongs to
 * @param options the QueryResultBundle that the facet belongs to
 */
export function formatFacetValueCount(
  count: number,
  facet: Pick<EnumerationFacet, 'binSize'>,
  options: AggregateCountDisplayOptions,
): string {
  const { binSize } = facet
  // The protected count of a binned value is its bin's lower bound; a suppressed count has no bin.
  const isBinMidpoint =
    binSize !== undefined && !isSuppressedFacetValueCount(count)
  return formatProtectedCount(
    {
      count: isBinMidpoint ? count - (binSize - 1) / 2 : count,
      binSize,
      isApproximate: binSize === undefined && isPostProcessingApplied(options),
    },
    options,
  )
}
