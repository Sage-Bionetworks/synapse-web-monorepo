import { ErrorBanner } from '@/components/error/ErrorBanner'
import DiscussionThread from '@/components/Forum/DiscussionThread'
import { ForumPage } from '@/components/Forum/ForumPage'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetEntityForum } from '@/synapse-queries/entity/useGetEntityForum'
import {
  getDiscussionPath,
  parseDiscussionToken,
} from '@/utils/places/DiscussionPlaceToken'
import { Box } from '@mui/material'
import { useNavigate } from 'react-router'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

const THREAD_LIST_LIMIT = 20
const THREAD_REPLY_LIMIT = 25

/** The Discussion tab: the project forum's threads, or the thread the URL names */
export default function DiscussionArea({ target }: EntityAreaProps) {
  const { project, areaToken } = target
  const projectId = project.id
  const navigate = useNavigate()
  const { data: forum, isLoading, error } = useGetEntityForum(projectId)
  const { threadId } = parseDiscussionToken(areaToken)

  let content
  if (threadId) {
    content = (
      <DiscussionThread
        key={threadId}
        threadId={threadId}
        limit={THREAD_REPLY_LIMIT}
      />
    )
  } else if (error) {
    content = <ErrorBanner error={error} />
  } else if (isLoading || !forum) {
    content = <SynapseSpinner />
  } else {
    content = (
      <ForumPage
        forumId={forum.id}
        limit={THREAD_LIST_LIMIT}
        onClickLink={id =>
          void navigate(getDiscussionPath(projectId, { threadId: id }))
        }
      />
    )
  }

  return (
    <Box className={styles.area}>
      <ProjectAreaMenu projectId={projectId} area="discussion" />
      {content}
    </Box>
  )
}
