import { getPlacePath } from './PlaceUrl'

/** The path of the TeamSearch place for a search text; SynapseWebClient's token is the text itself */
export function getTeamSearchPath(searchText: string): string {
  return getPlacePath('TeamSearch', encodeURIComponent(searchText))
}
