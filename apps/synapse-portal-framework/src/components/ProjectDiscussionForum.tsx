import { useCallback, useMemo } from 'react'
import { useLocation } from 'react-router'
import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import { DiscussionForum } from 'synapse-react-client/components/Forum/index'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import { useGetEntityForum } from 'synapse-react-client/synapse-queries/entity/useGetEntityForum'
import { getIgnoredQueryFilterSearchParamKey } from 'synapse-react-client/utils/functions/SqlFunctions'
import type { DiscussionLocation } from 'synapse-react-client/utils/places/DiscussionPlaceToken'

export const THREAD_ID_SEARCH_PARAM_KEY = getIgnoredQueryFilterSearchParamKey(
  'threadId',
  'forum',
)
export const REPLY_ID_SEARCH_PARAM_KEY = getIgnoredQueryFilterSearchParamKey(
  'replyId',
  'forum',
)

/** The forum location kept in a URL's search parameters */
export function parseForumSearch(search: string): DiscussionLocation {
  const searchParams = new URLSearchParams(search)
  return {
    threadId: searchParams.get(THREAD_ID_SEARCH_PARAM_KEY) ?? undefined,
    replyId: searchParams.get(REPLY_ID_SEARCH_PARAM_KEY) ?? undefined,
  }
}

/** The path that shows `location`, keeping the URL's other search parameters */
export function getForumSearchPath(
  pathname: string,
  search: string,
  { threadId, replyId }: DiscussionLocation,
): string {
  const params = new URLSearchParams(search)
  params.delete(THREAD_ID_SEARCH_PARAM_KEY)
  params.delete(REPLY_ID_SEARCH_PARAM_KEY)
  if (threadId) {
    params.set(THREAD_ID_SEARCH_PARAM_KEY, threadId)
  }
  if (replyId) {
    params.set(REPLY_ID_SEARCH_PARAM_KEY, replyId)
  }
  return `${pathname}?${params.toString()}`
}

/** The forum of the project named by the `id` search parameter; the thread shown is kept in the search parameters */
const ProjectDiscussionForum = () => {
  const { pathname, search } = useLocation()
  const projectId = new URLSearchParams(search).get('id') ?? ''
  const location = useMemo(() => parseForumSearch(search), [search])
  const { data: forum, isLoading, error } = useGetEntityForum(projectId)

  const getPath = useCallback(
    (location: DiscussionLocation) =>
      getForumSearchPath(pathname, search, location),
    [pathname, search],
  )

  if (error) {
    return <ErrorBanner error={error} />
  }
  if (isLoading || !forum?.id) {
    return <SynapseSpinner />
  }
  return (
    <DiscussionForum
      forumId={forum.id}
      projectId={projectId}
      location={location}
      getPath={getPath}
    />
  )
}

export default ProjectDiscussionForum
