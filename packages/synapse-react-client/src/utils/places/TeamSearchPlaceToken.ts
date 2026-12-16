import { parseSynId } from '@/utils/functions/RegularExpressions'
import { getPlacePath, splitPlaceToken } from './PlaceUrl'
import { getSynapsePlacePath } from './SynapsePlaceToken'

/** Separates the search text of a `TeamSearch:` token from the offset of the first result shown */
export const TEAM_SEARCH_START_DELIMITER = '/start/'

export type TeamSearchPlace = {
  searchTerm: string
  /** The offset of the first team shown */
  start: number
}

/** The path of the TeamSearch place for a search text; SynapseWebClient's token is the text itself */
export function getTeamSearchPath(searchText: string): string {
  return getPlacePath('TeamSearch', encodeURIComponent(searchText))
}

function decodeTokenComponent(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Parses a `TeamSearch:` token, `<term>[/start/<n>]`, still URL-encoded. The term is decoded; a missing or invalid
 * start is 0. As in SynapseWebClient, the token only has a start when it has exactly one delimiter.
 */
export function parseTeamSearchPlaceToken(token: string): TeamSearchPlace {
  const parts = splitPlaceToken(token, TEAM_SEARCH_START_DELIMITER)
  if (parts.length !== 2) {
    return { searchTerm: decodeTokenComponent(token), start: 0 }
  }
  const [term, startText] = parts
  const start = /^\d+$/.test(startText) ? Number(startText) : 0
  return { searchTerm: decodeTokenComponent(term), start }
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
    return getPlacePath(
      'PeopleSearch',
      encodeURIComponent(normalizedTerm.substring(1)),
    )
  }
  return null
}
