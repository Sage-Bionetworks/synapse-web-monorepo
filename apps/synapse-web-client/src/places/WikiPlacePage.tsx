import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import WikiPage from 'synapse-react-client/components/Wiki/WikiPage/WikiPage'
import { useCanEditWiki } from 'synapse-react-client/synapse-queries/wiki/useCanEditWiki'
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
  /** Whether the reader may edit the wiki */
  canEdit?: boolean
}

/** A wiki page in a wiki place, whose page tree links to the `Wiki:` place of each page. */
export function WikiPlaceView({
  wikiPage,
  notFoundMessage,
  canEdit = false,
}: WikiPlaceViewProps) {
  return (
    <div className={styles.page}>
      {wikiPage ? (
        <WikiPage
          wikiPage={wikiPage}
          getWikiPagePath={wikiPageId =>
            getWikiPlacePath({ ...wikiPage, wikiPageId })
          }
          canEdit={canEdit}
        />
      ) : (
        <ErrorBanner error={notFoundMessage} />
      )}
    </div>
  )
}

/** The wiki a `Wiki:` place names, which the reader may edit if they may update its owner, as SynapseWebClient allowed. */
function OwnerWikiPlaceView({
  wikiPage,
  notFoundMessage,
}: Omit<WikiPlaceViewProps, 'canEdit'> & {
  wikiPage: WikiPageOrRootReference
}) {
  const canEdit = useCanEditWiki(wikiPage)
  return (
    <WikiPlaceView
      wikiPage={wikiPage}
      notFoundMessage={notFoundMessage}
      canEdit={canEdit}
    />
  )
}

export default function WikiPlacePage({ token }: PlaceViewProps) {
  const wikiPage = parseWikiPlaceToken(token)
  const notFoundMessage = `Not a wiki: ${token}`
  return wikiPage ? (
    <OwnerWikiPlaceView wikiPage={wikiPage} notFoundMessage={notFoundMessage} />
  ) : (
    <WikiPlaceView wikiPage={null} notFoundMessage={notFoundMessage} />
  )
}
