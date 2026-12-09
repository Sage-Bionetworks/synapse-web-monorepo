import { VALUE_NOT_SET } from '@/utils/SynapseConstants'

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
 * Sorts facet values numerically by their lower then upper bound when every value is a
 * numeric interval: either bounded ("0-5", "6-10") or open-ended ("90+"). Text sorting such
 * values would otherwise place "6-10" after "56-60".
 *
 * {@link VALUE_NOT_SET} values are ignored when deciding whether the values are intervals,
 * and are placed last.
 *
 * @param values the facet values to sort
 * @param getValue returns the raw facet value string for an item
 * @returns a new sorted array, or `undefined` if any value is not a numeric interval
 */
export function sortNumericIntervalValues<T>(
  values: readonly T[],
  getValue: (item: T) => string,
): T[] | undefined {
  const intervals: { item: T; interval: NumericInterval }[] = []
  const notSetItems: T[] = []
  for (const item of values) {
    const value = getValue(item)
    if (value === VALUE_NOT_SET) {
      notSetItems.push(item)
      continue
    }
    const interval = parseNumericInterval(value)
    if (!interval) {
      return undefined
    }
    intervals.push({ item, interval })
  }
  if (intervals.length === 0) {
    return undefined
  }
  intervals.sort(
    (a, b) =>
      a.interval.lower - b.interval.lower ||
      a.interval.upper - b.interval.upper,
  )
  return [...intervals.map(({ item }) => item), ...notSetItems]
}
