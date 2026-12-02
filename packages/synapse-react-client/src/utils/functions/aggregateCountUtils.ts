import { FacetPostProcessingConfig } from '@sage-bionetworks/synapse-client'
import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import { isSuppressedFacetValueCount } from './enumerationFacet'

/**
 * Shown for a suppressed count when the QueryResultBundle has no suppression threshold to show it as below.
 */
export const SUPPRESSED_COUNT_TEXT = 'Suppressed'

/** The QueryResultBundle fields that determine how its protected counts are displayed. */
export type AggregateCountDisplayOptions = Pick<
  QueryResultBundle,
  'aggregateResultSummary'
>

/**
 * @returns true when the bundle's counts (its queryCount, facet counts, and the values of its post-processed columns)
 * were obscured by post-processing (rounding or noise), so they are approximate.
 */
export function isPostProcessingApplied(
  options: AggregateCountDisplayOptions,
): boolean {
  return options.aggregateResultSummary?.postProcessingApplied === true
}

/** Formats a count that post-processing (rounding or noise) obscured, e.g. `≈ 1,202`. */
export function formatApproximateCount(count: number): string {
  return `≈ ${count.toLocaleString()}`
}

/**
 * How a count was protected, as needed to display it.
 */
export type ProtectedCount = {
  /** The count, or for a binned count the inclusive lower bound of its bin. */
  count: number
  /** Set when the count is the lower bound of a bin of this width. */
  binSize?: number
  /** True when the count was obscured by post-processing that did not bin it. */
  isApproximate: boolean
}

/**
 * Formats a protected count for display:
 * - a suppressed count (non-zero and below the suppression threshold k) shows as below k, e.g. `< 20`, or as
 *   {@link SUPPRESSED_COUNT_TEXT} when the bundle has no suppression threshold
 * - a binned count with `binSize` > 1 shows as its bin's range, e.g. `1,200–1,204`
 * - an approximate count shows as such, e.g. `≈ 1,202`
 * - any other count, including one binned with a bin size of 1, shows as-is
 */
export function formatProtectedCount(
  { count, binSize, isApproximate }: ProtectedCount,
  options: AggregateCountDisplayOptions,
): string {
  if (isSuppressedFacetValueCount(count)) {
    const suppressionThreshold =
      options.aggregateResultSummary?.aggregateDataConfiguration
        ?.suppressionThreshold
    return suppressionThreshold === undefined
      ? SUPPRESSED_COUNT_TEXT
      : `< ${suppressionThreshold.toLocaleString()}`
  }
  if (binSize !== undefined && binSize > 1) {
    const binMax = count + binSize - 1
    return `${count.toLocaleString()}–${binMax.toLocaleString()}`
  }
  if (isApproximate) {
    return formatApproximateCount(count)
  }
  return count.toLocaleString()
}

function getRoundingBinSize(
  config: FacetPostProcessingConfig | undefined,
): number | undefined {
  const parameters = config?.parameters
  return config?.algorithm === 'ROUNDING' &&
    parameters?.concreteType ===
      'org.sagebionetworks.repo.model.FacetRoundingParameters'
    ? parameters.roundTo
    : undefined
}

/**
 * Formats a value of a column that holds post-processed counts (`SelectColumn.isPostProcessed`). With ROUNDING the
 * value is the lower bound of its bin, which is `roundTo` wide; with NOISE it is approximate.
 */
export function formatPostProcessedCellCount(
  count: number,
  options: AggregateCountDisplayOptions,
): string {
  const binSize = getRoundingBinSize(
    options.aggregateResultSummary?.aggregateDataConfiguration
      ?.facetPostProcessingConfig,
  )
  return formatProtectedCount(
    {
      count,
      binSize,
      isApproximate: binSize === undefined && isPostProcessingApplied(options),
    },
    options,
  )
}
