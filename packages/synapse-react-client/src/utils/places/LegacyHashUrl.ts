/**
 * The path that a SynapseWebClient URL in the legacy hash form (`/#!Synapse:syn123`) now has (`/Synapse:syn123`), or
 * `null` if the URL is not in that form. Only `#!` marks the legacy form: other hashes, such as a table query's
 * `#query/...`, belong to the page.
 *
 * The function is self-contained, with no imports or outer variables, so that a host can also run its source as an
 * inline script before the app loads.
 */
export function getPathFromLegacyHashUrl(
  location: Pick<Location, 'hash'>,
): string | null {
  if (!location.hash.startsWith('#!')) {
    return null
  }
  // Leading slashes would make the path a link to another site (`//example.com`), as would `\`, which browsers read
  // as `/` here. Browsers drop tabs and line breaks anywhere in a URL before reading it, so they can't hide a slash.
  const token = location.hash
    .slice(2)
    .replaceAll(/[\t\n\r]/g, '')
    .replace(/^[/\\]+/, '')
  // A table query moved from the place token to the page's hash (SWC-6854)
  const path = token.startsWith('Synapse:')
    ? token.replace('/tables/query/', '/tables/#query/')
    : token
  return '/' + path
}
