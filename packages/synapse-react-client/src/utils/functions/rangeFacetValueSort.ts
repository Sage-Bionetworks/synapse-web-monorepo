import { VALUE_NOT_SET } from '@/utils/SynapseConstants'

type NumericRange = { lower: number; upper: number }

const NUMBER = String.raw`(\d+(?:\.\d+)?)`
const BOUNDED_RANGE_PATTERN = new RegExp(
  String.raw`^\s*${NUMBER}\s*-\s*${NUMBER}\s*$`,
)
const OPEN_ENDED_RANGE_PATTERN = new RegExp(String.raw`^\s*${NUMBER}\s*\+\s*$`)

function parseNumericRange(value: string): NumericRange | undefined {
  const bounded = BOUNDED_RANGE_PATTERN.exec(value)
  if (bounded) {
    return { lower: Number(bounded[1]), upper: Number(bounded[2]) }
  }
  const openEnded = OPEN_ENDED_RANGE_PATTERN.exec(value)
  if (openEnded) {
    return { lower: Number(openEnded[1]), upper: Infinity }
  }
  return undefined
}

/**
 * Sorts facet values numerically by their lower then upper bound when every value is a
 * numeric range: either bounded ("0-5", "6-10") or open-ended ("90+"). Text sorting such
 * values would otherwise place "6-10" after "56-60".
 *
 * {@link VALUE_NOT_SET} values are ignored when deciding whether the values are ranges,
 * and are placed last.
 *
 * @param values the facet values to sort
 * @param getValue returns the raw facet value string for an item
 * @returns a new sorted array, or `undefined` if any value is not a numeric range
 */
export function sortRangeFacetValues<T>(
  values: readonly T[],
  getValue: (item: T) => string,
): T[] | undefined {
  const ranges: { item: T; range: NumericRange }[] = []
  const notSetItems: T[] = []
  for (const item of values) {
    const value = getValue(item)
    if (value === VALUE_NOT_SET) {
      notSetItems.push(item)
      continue
    }
    const range = parseNumericRange(value)
    if (!range) {
      return undefined
    }
    ranges.push({ item, range })
  }
  if (ranges.length === 0) {
    return undefined
  }
  ranges.sort(
    (a, b) => a.range.lower - b.range.lower || a.range.upper - b.range.upper,
  )
  return [...ranges.map(({ item }) => item), ...notSetItems]
}
