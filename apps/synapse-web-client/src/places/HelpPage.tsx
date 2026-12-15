import { findWikiAlias } from 'synapse-react-client/utils/places/WikiPlaceToken'
import { decodeQueryComponent } from '../decodeQueryComponent'
import type { PlaceViewProps } from '../placeRoutes'
import { WikiPlaceView } from './WikiPlacePage'

/** A help page: the wiki that SynapseWebClient's configuration names by the place's alias. */
export default function HelpPage({ token }: PlaceViewProps) {
  const alias = decodeQueryComponent(token)
  return (
    <WikiPlaceView
      wikiPage={findWikiAlias(alias)}
      notFoundMessage={`Help page not found: ${alias}`}
    />
  )
}
