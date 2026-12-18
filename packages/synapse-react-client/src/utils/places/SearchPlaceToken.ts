import { decodePlaceTokenValue, splitPlaceToken } from './PlaceUrl'

/** Separates the search text of a search place token (`TeamSearch:`, `PeopleSearch:`) from the offset of the first result shown */
const SEARCH_START_DELIMITER = '/start/'

export type SearchPlace = {
  searchTerm: string
  /** The offset of the first result shown */
  start: number
}

/** The token of a search place: the encoded search text, then the start offset when it is past the first result */
export function getSearchPlaceToken(searchText: string, start = 0): string {
  const term = encodeURIComponent(searchText)
  return start > 0 ? `${term}${SEARCH_START_DELIMITER}${start}` : term
}

/**
 * Parses a search place token, `<term>[/start/<n>]`, still URL-encoded. The term is decoded; a missing or invalid
 * start is 0. As in SynapseWebClient, the token only has a start when it has exactly one delimiter.
 */
export function parseSearchPlaceToken(token: string): SearchPlace {
  const parts = splitPlaceToken(token, SEARCH_START_DELIMITER)
  if (parts.length !== 2) {
    return { searchTerm: decodePlaceTokenValue(token), start: 0 }
  }
  const [term, startText] = parts
  return {
    searchTerm: decodePlaceTokenValue(term),
    start: parseOffset(startText),
  }
}

/** A result offset written as digits, or 0 when it is not one */
function parseOffset(text: string): number {
  const offset = /^\d+$/.test(text) ? Number(text) : Number.NaN
  return Number.isSafeInteger(offset) ? offset : 0
}
