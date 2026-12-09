import { getCorrespondingColumnForFacet } from '@/utils/functions/queryUtils'
import { VALUE_NOT_SET } from '@/utils/SynapseConstants'
import {
  ColumnModel,
  FacetColumnResult,
  FacetColumnSortConfig,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'

type NumericInterval = { lower: number; upper: number }

const NUMBER = String.raw`(\d+(?:\.\d+)?)`
const BOUNDED_INTERVAL_PATTERN = new RegExp(
  String.raw`^\s*${NUMBER}\s*-\s*${NUMBER}\s*$`,
)
const OPEN_ENDED_INTERVAL_PATTERN = new RegExp(
  String.raw`^\s*${NUMBER}\s*\+\s*$`,
)

function parseNumericInterval(value: string): NumericInterval | undefined {
  const bounded = BOUNDED_INTERVAL_PATTERN.exec(value)
  if (bounded) {
    return { lower: Number(bounded[1]), upper: Number(bounded[2]) }
  }
  const openEnded = OPEN_ENDED_INTERVAL_PATTERN.exec(value)
  if (openEnded) {
    return { lower: Number(openEnded[1]), upper: Infinity }
  }
  return undefined
}

/**
 * Returns the facet values in interval order with {@link VALUE_NOT_SET} last, or undefined unless every other value
 * is a numeric interval.
 */
function sortNumericIntervalValues<T extends { value: string }>(
  facetValues: readonly T[],
): T[] | undefined {
  const intervals: { facetValue: T; interval: NumericInterval }[] = []
  const notSetValues: T[] = []
  for (const facetValue of facetValues) {
    if (facetValue.value === VALUE_NOT_SET) {
      notSetValues.push(facetValue)
      continue
    }
    const interval = parseNumericInterval(facetValue.value)
    if (!interval) {
      return undefined
    }
    intervals.push({ facetValue, interval })
  }
  if (intervals.length === 0) {
    return undefined
  }
  intervals.sort(
    (a, b) =>
      a.interval.lower - b.interval.lower ||
      a.interval.upper - b.interval.upper,
  )
  return [...intervals.map(({ facetValue }) => facetValue), ...notSetValues]
}

/**
 * True when every facet value, ignoring {@link VALUE_NOT_SET}, is a numeric interval: either bounded ("0-5", "6-10")
 * or open-ended ("90+").
 */
export function isNumericIntervalFacet(
  facetValues: readonly { value: string }[],
): boolean {
  return sortNumericIntervalValues(facetValues) !== undefined
}

function isAscendingValueSort(sortConfig: FacetColumnSortConfig | undefined) {
  // Without a sort config the UI orders values itself; ascending value order is the only configured order that
  // interval order satisfies.
  return (
    sortConfig === undefined ||
    (sortConfig.property === 'VALUE' && sortConfig.direction === 'ASC')
  )
}

function sortNumericIntervalFacet(
  facet: FacetColumnResult,
  columnModels: ColumnModel[],
): FacetColumnResult {
  const columnModel = getCorrespondingColumnForFacet(facet, columnModels)
  if (!columnModel || !isAscendingValueSort(columnModel.facetSortConfig)) {
    return facet
  }
  switch (facet.concreteType) {
    case 'org.sagebionetworks.repo.model.table.FacetColumnResultValues': {
      const facetValues = sortNumericIntervalValues(facet.facetValues)
      return facetValues ? { ...facet, facetValues } : facet
    }
    case 'org.sagebionetworks.repo.model.table.FacetColumnResultBinnedValues': {
      const binnedValues = sortNumericIntervalValues(facet.binnedValues)
      return binnedValues ? { ...facet, binnedValues } : facet
    }
    default:
      return facet
  }
}

/**
 * Orders the values of each numeric interval facet (see {@link isNumericIntervalFacet}) by lower then upper bound,
 * with {@link VALUE_NOT_SET} last. The server sorts these values as text, which places "6-10" after "56-60".
 *
 * A facet keeps the server's order when its column's `facetSortConfig` sorts by frequency or in descending order,
 * or when the bundle has no column model for it.
 */
export function sortNumericIntervalFacetValues(
  bundle: QueryResultBundle | undefined,
): QueryResultBundle | undefined {
  if (!bundle?.facets) {
    return bundle
  }
  const columnModels = bundle.columnModels ?? []
  return {
    ...bundle,
    facets: bundle.facets.map(facet =>
      sortNumericIntervalFacet(facet, columnModels),
    ),
  }
}
