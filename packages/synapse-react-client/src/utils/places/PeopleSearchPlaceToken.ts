import { getPlacePath } from './PlaceUrl'
import {
  getSearchPlaceToken,
  parseSearchPlaceToken,
  SearchPlace,
} from './SearchPlaceToken'

export type PeopleSearchPlace = SearchPlace

/** The path of the PeopleSearch place for a search text, starting at the result offset `start` */
export function getPeopleSearchPath(searchText: string, start = 0): string {
  return getPlacePath('PeopleSearch', getSearchPlaceToken(searchText, start))
}

/**
 * Parses a `PeopleSearch:` token, `<term>[/start/<n>]`, still URL-encoded. The term is decoded; a missing or invalid
 * start is 0.
 */
export function parsePeopleSearchPlaceToken(token: string): PeopleSearchPlace {
  return parseSearchPlaceToken(token)
}
