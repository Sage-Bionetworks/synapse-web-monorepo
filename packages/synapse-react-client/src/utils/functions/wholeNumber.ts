/** Inclusive bounds of a whole number; without `max`, it has no upper bound. */
export type WholeNumberBounds = { min: number; max?: number }

/**
 * Whether `value`, as entered, is a whole number within `bounds`. Blank is not. A number too large
 * for a JavaScript number to hold exactly is not either, since it would be sent as another number.
 */
export function isWholeNumberWithin(value: string, bounds: WholeNumberBounds) {
  const number = Number(value)
  return (
    value.trim() !== '' &&
    Number.isSafeInteger(number) &&
    number >= bounds.min &&
    (bounds.max == null || number <= bounds.max)
  )
}

/** Why a value isn't a whole number within `bounds`. */
export function getWholeNumberBoundsMessage({ min, max }: WholeNumberBounds) {
  return max == null
    ? `Must be a whole number of at least ${min}`
    : `Must be a whole number from ${min} to ${max}`
}
