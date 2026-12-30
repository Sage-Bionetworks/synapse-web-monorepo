import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import MarkdownSynapse from 'synapse-react-client/components/Markdown/MarkdownSynapse'
import {
  findWikiAlias,
  parseWikiPlaceToken,
} from 'synapse-react-client/utils/places/WikiPlaceToken'
import { decodeQueryComponent } from '../decodeQueryComponent'
import type { PlaceViewProps } from '../placeRoutes'
import PlacePageLayout from 'synapse-react-client/components/layout/PlacePageLayout'
import styles from './WikiPlacePage.module.scss'

/** A wiki page on its own, without its page tree or history: by its full key, or by an alias. */
export default function StandaloneWikiPage({ token }: PlaceViewProps) {
  const name = decodeQueryComponent(token)
  // As in SynapseWebClient, a token that isn't a full key (owner, owner type and page) is an alias
  const key = parseWikiPlaceToken(name)
  const wikiPlace = key?.wikiPageId ? key : findWikiAlias(name)
  return (
    <PlacePageLayout>
      <div className={styles.standalone}>
        {wikiPlace ? (
          <MarkdownSynapse
            ownerId={wikiPlace.ownerObjectId}
            wikiId={wikiPlace.wikiPageId}
            objectType={wikiPlace.ownerObjectType}
            loadingSkeletonRowCount={10}
          />
        ) : (
          <ErrorBanner
            error={
              name
                ? `Wiki alias not found: ${name}`
                : 'No wiki alias or key given.'
            }
          />
        )}
      </div>
    </PlacePageLayout>
  )
}
