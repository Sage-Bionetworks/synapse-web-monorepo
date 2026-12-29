import TeamSearchPage from 'synapse-react-client/components/team/TeamSearchPage'
import { parseTeamSearchPlaceToken } from 'synapse-react-client/utils/places/TeamSearchPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The team search page at a `TeamSearch:` place; a new search starts with its own text in the box */
export default function TeamSearchPlacePage({ token }: PlaceViewProps) {
  return <TeamSearchPage key={token} place={parseTeamSearchPlaceToken(token)} />
}
