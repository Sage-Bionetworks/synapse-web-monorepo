import { useDocumentMetadata } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import { CHALLENGES_WIKI } from 'synapse-react-client/utils/places/WikiPlaceToken'
import { WikiPlaceView } from './WikiPlacePage'

export const CHALLENGES_TITLE = 'Challenges'

/** The challenges overview: the Challenges project's root wiki, read-only, whatever the token. */
export default function ChallengesPage() {
  useDocumentMetadata({ title: CHALLENGES_TITLE })
  return (
    <WikiPlaceView
      wikiPage={CHALLENGES_WIKI}
      notFoundMessage="Challenges page not found"
    />
  )
}
