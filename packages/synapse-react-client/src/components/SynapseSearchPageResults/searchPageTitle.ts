/**
 * The document title of a search: `Searching for: <terms>`, as SynapseWebClient titled it, or none (the app's default)
 * for a query without terms
 */
export function getSearchPageTitle(
  queryTerm: readonly string[] = [],
): string | undefined {
  return queryTerm.length > 0
    ? `Searching for: ${queryTerm.join(' ')}`
    : undefined
}
