import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import DiscussionForum from '@/components/Forum/DiscussionForum'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetEntityForum } from '@/synapse-queries/entity/useGetEntityForum'
import {
  DiscussionLocation,
  getDiscussionPath,
  getSynapseForumPath,
  parseDiscussionToken,
  SYNAPSE_FORUM_PROJECT_ID,
  withLegacyReplyId,
} from '@/utils/places/DiscussionPlaceToken'
import { Box } from '@mui/material'
import { useCallback, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export const SHOW_DELETED_THREADS_TEXT = 'Show Deleted Threads'
export const HIDE_DELETED_THREADS_TEXT = 'Hide Deleted Threads'

/**
 * The Discussion tab: the project forum's threads, or the thread (and reply) the URL names.
 * The Synapse help forum's project is shown at its own place.
 */
export default function DiscussionArea(props: EntityAreaProps) {
  const { project, areaToken } = props.target
  const { search } = useLocation()
  const location = parseDiscussionToken(areaToken)
  const legacyLocation = withLegacyReplyId(
    location,
    new URLSearchParams(search),
  )

  if (legacyLocation !== location) {
    return (
      <Navigate replace to={getDiscussionPath(project.id, legacyLocation)} />
    )
  }
  if (project.id === SYNAPSE_FORUM_PROJECT_ID) {
    return <Navigate replace to={getSynapseForumPath(location)} />
  }
  // Moderator state (the deleted-threads toggle) belongs to one project
  return <ProjectDiscussion key={project.id} {...props} location={location} />
}

function ProjectDiscussion({
  target,
  location,
}: EntityAreaProps & { location: DiscussionLocation }) {
  const { project } = target
  const projectId = project.id
  const canModerate = project.bundle?.permissions.canModerate ?? false
  const isListView = !location.threadId
  const [showDeletedThreads, setShowDeletedThreads] = useState(false)
  const { data: forum, isLoading, error } = useGetEntityForum(projectId)
  const getPath = useCallback(
    (loc: DiscussionLocation) => getDiscussionPath(projectId, loc),
    [projectId],
  )

  const hostActions = useMemo<EntityActionConfigurationMap>(
    () => ({
      SHOW_DELETED_THREADS: {
        visible: canModerate && isListView,
        text: showDeletedThreads
          ? HIDE_DELETED_THREADS_TEXT
          : SHOW_DELETED_THREADS_TEXT,
        onClick: () => setShowDeletedThreads(shown => !shown),
      },
    }),
    [canModerate, isListView, showDeletedThreads],
  )

  let content
  if (error) {
    content = <ErrorBanner error={error} />
  } else if (isLoading || !forum) {
    content = <SynapseSpinner />
  } else {
    content = (
      <DiscussionForum
        forumId={forum.id}
        projectId={projectId}
        location={location}
        getPath={getPath}
        showDeletedThreads={canModerate && showDeletedThreads}
      />
    )
  }

  return (
    <Box className={styles.area}>
      <ProjectAreaMenu
        projectId={projectId}
        area="discussion"
        hostActions={hostActions}
      />
      {content}
    </Box>
  )
}
