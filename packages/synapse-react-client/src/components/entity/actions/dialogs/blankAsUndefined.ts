/** A form value the user left empty or blank, as Synapse expects an unset field */
export function blankAsUndefined(
  value: string | undefined,
): string | undefined {
  return value?.trim() ? value : undefined
}
