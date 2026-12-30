import PeopleSearchPage from 'synapse-react-client/components/PeopleSearch/PeopleSearchPage'
import { parsePeopleSearchPlaceToken } from 'synapse-react-client/utils/places/PeopleSearchPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The people search page at a `PeopleSearch:` place; a new search starts with its own text in the box */
export default function PeopleSearchPlacePage({ token }: PlaceViewProps) {
  return (
    <PeopleSearchPage key={token} place={parsePeopleSearchPlaceToken(token)} />
  )
}
