import {
  DEFAULT_PLACE_TOKEN,
  getPlacePath,
  parseParameterizedPlaceToken,
} from './PlaceUrl'
import { getSynapsePlacePath } from './SynapsePlaceToken'

export const THREAD_ID_PARAMETER = 'threadId'
export const REPLY_ID_PARAMETER = 'replyId'
/** GWT portal.properties forum_project_id / default_thread_id */
export const SYNAPSE_FORUM_PROJECT_ID = 'syn5637528'
export const DEFAULT_FORUM_THREAD_ID = '234'

/** Query parameters naming a reply in discussion links that predate the reply's place in the token */
const LEGACY_REPLY_ID_PARAMETERS = ['replyid', 'replyId']

/** The thread, and the reply in it, that a discussion place token names */
export type DiscussionLocation = { threadId?: string; replyId?: string }

/**
 * Parses the token of a project's Discussion tab or of `SynapseForum:` (`threadId=1&replyId=2`, in any order). An empty
 * or `default` token, or one without a thread, names the thread list; malformed pairs are ignored.
 */
export function parseDiscussionToken(
  token: string | undefined,
): DiscussionLocation {
  if (!token || token === DEFAULT_PLACE_TOKEN) {
    return {}
  }
  const parameters = parseParameterizedPlaceToken(token)
  const location: DiscussionLocation = {}
  if (parameters[THREAD_ID_PARAMETER]) {
    location.threadId = parameters[THREAD_ID_PARAMETER]
  }
  if (parameters[REPLY_ID_PARAMETER]) {
    location.replyId = parameters[REPLY_ID_PARAMETER]
  }
  return location
}

/**
 * The location with the reply id of a legacy `?replyid=`/`?replyId=` link (non-empty, first of the two), when it
 * names a thread; else the location itself
 */
export function withLegacyReplyId(
  location: DiscussionLocation,
  search: URLSearchParams,
): DiscussionLocation {
  const replyId = LEGACY_REPLY_ID_PARAMETERS.map(name => search.get(name)).find(
    Boolean,
  )
  return location.threadId && replyId ? { ...location, replyId } : location
}

/** The token naming `location`: `threadId=X[&replyId=Y]`, or '' for the thread list (a reply needs its thread) */
export function getDiscussionToken({
  threadId,
  replyId,
}: DiscussionLocation): string {
  if (!threadId) {
    return ''
  }
  const threadParameter = `${THREAD_ID_PARAMETER}=${threadId}`
  return replyId
    ? `${threadParameter}&${REPLY_ID_PARAMETER}=${replyId}`
    : threadParameter
}

/** The path of `location` in the Synapse help forum: `/SynapseForum:<token>`, `/SynapseForum:default` for the list */
export function getSynapseForumPath(location: DiscussionLocation = {}): string {
  return getPlacePath(
    'SynapseForum',
    getDiscussionToken(location) || DEFAULT_PLACE_TOKEN,
  )
}

/**
 * The path of `location` in a project's Discussion tab: `/Synapse:<projectId>/discussion/<token>`. The Synapse help
 * forum's project is shown at `SynapseForum:`, so its path is {@link getSynapseForumPath}.
 */
export function getDiscussionPath(
  projectId: string,
  location: DiscussionLocation = {},
): string {
  if (projectId === SYNAPSE_FORUM_PROJECT_ID) {
    return getSynapseForumPath(location)
  }
  return getSynapsePlacePath({
    entityId: projectId,
    area: 'discussion',
    areaToken: getDiscussionToken(location),
  })
}
