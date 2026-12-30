import { Navigate, useLocation } from 'react-router'
import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import DiscussionForum from 'synapse-react-client/components/Forum/DiscussionForum'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { useGetEntityForum } from 'synapse-react-client/synapse-queries/entity/useGetEntityForum'
import { useDocumentMetadata } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import {
  getSynapseForumPath,
  parseDiscussionToken,
  SYNAPSE_FORUM_PROJECT_ID,
  withLegacyReplyId,
} from 'synapse-react-client/utils/places/DiscussionPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'
import PlacePageLayout from 'synapse-react-client/components/layout/PlacePageLayout'

export const SYNAPSE_FORUM_TITLE = 'Help Forum'

/** The Synapse help forum: the forum of the Synapse forum project, or the thread (and reply) its token names */
export default function SynapseForumPage({ token }: PlaceViewProps) {
  useDocumentMetadata({ title: SYNAPSE_FORUM_TITLE })
  const { search } = useLocation()
  const location = parseDiscussionToken(token)
  const legacyLocation = withLegacyReplyId(
    location,
    new URLSearchParams(search),
  )
  const {
    data: forum,
    isLoading,
    error,
  } = useGetEntityForum(SYNAPSE_FORUM_PROJECT_ID)

  if (legacyLocation !== location) {
    return <Navigate replace to={getSynapseForumPath(legacyLocation)} />
  }

  let content
  if (error) {
    content = <ErrorBanner error={error} />
  } else if (isLoading || !forum) {
    content = <SynapseSpinner />
  } else {
    content = (
      <DiscussionForum
        forumId={forum.id}
        projectId={SYNAPSE_FORUM_PROJECT_ID}
        location={location}
        getPath={getSynapseForumPath}
      />
    )
  }

  return (
    <PlacePageLayout header={{ title: SYNAPSE_FORUM_TITLE }}>
      {content}
    </PlacePageLayout>
  )
}
