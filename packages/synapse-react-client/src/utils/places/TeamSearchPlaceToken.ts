import { parseSynId } from '@/utils/functions/RegularExpressions'
import { getPeopleSearchPath } from './PeopleSearchPlaceToken'
import { getPlacePath } from './PlaceUrl'
import {
  getSearchPlaceToken,
  parseSearchPlaceToken,
  SearchPlace,
} from './SearchPlaceToken'
import { getSynapsePlacePath } from './SynapsePlaceToken'

export type TeamSearchPlace = SearchPlace

/** The path of the TeamSearch place for a search text; SynapseWebClient's token is the text itself */
export function getTeamSearchPath(searchText: string): string {
  return getPlacePath('TeamSearch', getSearchPlaceToken(searchText))
}

/**
 * Parses a `TeamSearch:` token, `<term>[/start/<n>]`, still URL-encoded. The term is decoded; a missing or invalid
 * start is 0.
 */
export function parseTeamSearchPlaceToken(token: string): TeamSearchPlace {
  return parseSearchPlaceToken(token)
}

/**
 * Where SynapseWebClient sent a team search instead of searching teams: a Synapse ID goes to its entity, and `@name`
 * to the people search for the name. `null` when the term is searched as typed.
 */
export function getTeamSearchRedirectPath(searchTerm: string): string | null {
  const normalizedTerm = searchTerm.trim().toLowerCase()
  const reference = parseSynId(normalizedTerm)
  if (reference) {
    return getSynapsePlacePath({
      entityId: reference.targetId,
      versionNumber: reference.targetVersionNumber,
    })
  }
  if (normalizedTerm.startsWith('@')) {
    return getPeopleSearchPath(normalizedTerm.substring(1))
  }
  return null
}
