import { RJSFValidationError } from '@rjsf/utils'

/** The top-level property an RJSF error's `property` path (e.g. `.a.b`, `.a[0]`, `['a b']`) starts with. */
export function getTopLevelPropertyKey(
  error: RJSFValidationError,
): string | undefined {
  const match = error.property?.match(
    /^\.?(?:\['((?:[^'\\]|\\.)*)'\]|([^.[\]]+))/,
  )
  return match?.[1] ?? match?.[2]
}
