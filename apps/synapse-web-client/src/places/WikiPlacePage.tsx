import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import WikiPage from 'synapse-react-client/components/Wiki/WikiPage/WikiPage'
import type { WikiPageOrRootReference } from 'synapse-react-client/synapse-queries/wiki/WikiPageReference'
import {
  getWikiPlacePath,
  parseWikiPlaceToken,
} from 'synapse-react-client/utils/places/WikiPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'
import styles from './WikiPlacePage.module.scss'

export type WikiPlaceViewProps = {
  /** The wiki the place names, if any */
  wikiPage: WikiPageOrRootReference | null
  /** Why the place shows no wiki, when it names none */
  notFoundMessage: string
}

/** A wiki page in a wiki place, whose page tree links to the `Wiki:` place of each page. */
export function WikiPlaceView({
  wikiPage,
  notFoundMessage,
}: WikiPlaceViewProps) {
  return (
    <div className={styles.page}>
      {wikiPage ? (
        <WikiPage
          wikiPage={wikiPage}
          getWikiPagePath={wikiPageId =>
            getWikiPlacePath({ ...wikiPage, wikiPageId })
          }
        />
      ) : (
        <ErrorBanner error={notFoundMessage} />
      )}
    </div>
  )
}

export default function WikiPlacePage({ token }: PlaceViewProps) {
  return (
    <WikiPlaceView
      wikiPage={parseWikiPlaceToken(token)}
      notFoundMessage={`Not a wiki: ${token}`}
    />
  )
}
