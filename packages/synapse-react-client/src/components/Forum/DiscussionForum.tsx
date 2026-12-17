import ForumSearch from '@/components/ForumSearch/ForumSearch'
import MarkdownSynapse from '@/components/Markdown/MarkdownSynapse'
import { SignInRequiredModal } from '@/components/SignInRequiredModal/SignInRequiredModal'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useGetForumThreadCount } from '@/synapse-queries/forum/useForum'
import {
  useGetThreadBody,
  useGetThreadBundle,
} from '@/synapse-queries/forum/useThread'
import { useSubscription } from '@/synapse-queries/subscription/useSubscription'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  DEFAULT_FORUM_THREAD_ID,
  DiscussionLocation,
} from '@/utils/places/DiscussionPlaceToken'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { Box, Button, Paper, Stack, Typography } from '@mui/material'
import {
  DiscussionFilter,
  ObjectType,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import { DiscussionFilter as DiscussionFilterGenerated } from '@sage-bionetworks/synapse-client'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useCallback, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import { DiscussionThread } from './DiscussionThread'
import ForumCountAlert from './ForumCountAlert'
import { ForumTable } from './ForumTable'
import { ForumThreadEditor } from './ForumThreadEditor'
import { SubscribersModal } from './SubscribersModal'

// Over the page's own title (e.g. its project's Discussion tab): SynapseWebClient titled a thread's page by the thread
const THREAD_TITLE_PRIORITY = 1

dayjs.extend(relativeTime)

export const DISCUSSION_HEADING = 'Discussion'
export const SHOW_ALL_THREADS_TEXT = 'Show All Threads'
export const FOLLOW_TEXT = 'Follow'
export const UNFOLLOW_TEXT = 'Unfollow'
export const NEW_THREAD_TEXT = 'New Thread'
export const DELETED_THREADS_TITLE = 'Deleted Threads'
export const EMPTY_FORUM_TEXT = 'There are no threads in this forum yet.'
export const THREAD_PAGE_SIZE = 20
export const REPLY_PAGE_SIZE = 30

export type DiscussionForumProps = {
  forumId: string
  projectId: string
  location: DiscussionLocation
  /** The path of a location in this forum; the forum links and navigates to it */
  getPath: (location: DiscussionLocation) => string
  /** Whether the list shows the forum's deleted threads too; controlled by the host. Defaults to false. */
  showDeletedThreads?: boolean
}

/**
 * A project's forum. The list view shows its heading, followers, search, Follow and New Thread above the list of its
 * threads; the thread view shows the heading, a link back to the list and the thread `location` names. Navigates with
 * react-router, so it must be rendered in the host's router.
 */
export default function DiscussionForum(props: DiscussionForumProps) {
  const {
    forumId,
    projectId,
    location,
    getPath,
    showDeletedThreads = false,
  } = props
  const { threadId, replyId } = location
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()
  const isSignedIn = accessToken != null
  const [isShowingSearchResults, setIsShowingSearchResults] = useState(false)
  const [isShowingFollowers, setIsShowingFollowers] = useState(false)
  const [isShowingSignIn, setIsShowingSignIn] = useState(false)
  const [isEditingThread, setIsEditingThread] = useState(false)
  const [countAlertKey, setCountAlertKey] = useState(0)
  const { subscription, isLoading, toggleSubscribed } = useSubscription(
    forumId,
    SubscriptionObjectType.FORUM,
  )
  const { data: threadCount } = useGetForumThreadCount(
    forumId,
    DiscussionFilterGenerated.NO_FILTER,
  )
  const { data: shownThread } = useGetThreadBundle(threadId ?? '', {
    enabled: !!threadId,
  })
  useDocumentMetadata({
    title: threadId ? shownThread?.title : undefined,
    priority: THREAD_TITLE_PRIORITY,
  })
  // Stable, so the thread tables keep their rows across renders
  const openThread = useCallback(
    (id: string) => void navigate(getPath({ threadId: id })),
    [navigate, getPath],
  )
  const getReplyUrl = useCallback(
    (id: string) =>
      new URL(getPath({ threadId, replyId: id }), window.location.origin).href,
    [getPath, threadId],
  )
  // The alert compares later counts with the first it sees, so it restarts whenever the shown list is current
  const resetCountAlert = () => setCountAlertKey(key => key + 1)

  // The thread count is cached under the forum's threads, so this reloads both
  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: keyFactory.getAllForumThreadsQueryKey(forumId),
    })
    resetCountAlert()
  }

  const requireSignIn = (action: () => void) => {
    if (isSignedIn) {
      action()
    } else {
      setIsShowingSignIn(true)
    }
  }

  if (threadId) {
    // Adjusting state while rendering: the search unmounts here, so it can't report its results hidden, and the
    // list must show when the user goes back to it
    if (isShowingSearchResults) {
      setIsShowingSearchResults(false)
    }
    return (
      <Stack spacing={2}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}
        >
          <Typography variant="headline3" component="h3">
            {DISCUSSION_HEADING}
          </Typography>
          <Button
            component={RouterLink}
            to={getPath({})}
            startIcon={<ArrowBack />}
          >
            {SHOW_ALL_THREADS_TEXT}
          </Button>
        </Stack>
        <DiscussionThread
          key={threadId}
          threadId={threadId}
          limit={REPLY_PAGE_SIZE}
          replyId={replyId}
          getReplyUrl={getReplyUrl}
          onShowAllReplies={() => void navigate(getPath({ threadId }))}
          onDeletedOrRestored={() => void navigate(getPath({}))}
        />
      </Stack>
    )
  }

  return (
    <Stack spacing={2}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}
      >
        {!isShowingSearchResults && (
          <>
            <Typography variant="headline3" component="h3">
              {DISCUSSION_HEADING}
            </Typography>
            <SubscribersModal
              id={forumId}
              objectType={SubscriptionObjectType.FORUM}
              showModal={isShowingFollowers}
              handleModal={setIsShowingFollowers}
            />
          </>
        )}
        <Box sx={{ flexGrow: 1 }}>
          <ForumSearch
            forumId={forumId}
            projectId={projectId}
            getPath={getPath}
            onSearchResultsVisible={setIsShowingSearchResults}
          />
        </Box>
        {!isShowingSearchResults && (
          <>
            <Button
              variant={subscription ? 'outlined' : 'contained'}
              disabled={isLoading}
              onClick={() => requireSignIn(toggleSubscribed)}
            >
              {subscription ? UNFOLLOW_TEXT : FOLLOW_TEXT}
            </Button>
            <Button
              variant="contained"
              onClick={() => requireSignIn(() => setIsEditingThread(true))}
            >
              {NEW_THREAD_TEXT}
            </Button>
          </>
        )}
      </Stack>
      {!isShowingSearchResults && (
        <>
          <ForumCountAlert
            key={countAlertKey}
            count={threadCount}
            onRefresh={() => void refresh()}
          />
          <ThreadList
            forumId={forumId}
            showDeletedThreads={showDeletedThreads}
            onClickThread={openThread}
          />
        </>
      )}
      {/* Creating the thread has already reloaded the lists and the count */}
      <ForumThreadEditor
        isReply={false}
        id={forumId}
        isDialog
        openDialog={isEditingThread}
        onSaved={resetCountAlert}
        onClose={() => setIsEditingThread(false)}
      />
      <SignInRequiredModal
        open={isShowingSignIn}
        hasCancelButton={false}
        onHide={() => setIsShowingSignIn(false)}
      />
    </Stack>
  )
}

type ThreadListProps = {
  forumId: string
  showDeletedThreads: boolean
  onClickThread: (threadId: string) => void
}

function ThreadList(props: ThreadListProps) {
  const { forumId, showDeletedThreads, onClickThread } = props
  const [isEmpty, setIsEmpty] = useState(false)

  return (
    <>
      {showDeletedThreads && (
        <Box>
          <Typography variant="headline3" component="h4">
            {DELETED_THREADS_TITLE}
          </Typography>
          <ForumTable
            forumId={forumId}
            filter={DiscussionFilter.DELETED_ONLY}
            limit={THREAD_PAGE_SIZE}
            maxHeight="none"
            onClickLink={onClickThread}
          />
        </Box>
      )}
      {/* Stays mounted while the forum is empty, so it reports the first new thread */}
      <Box sx={{ display: isEmpty ? 'none' : undefined }}>
        <ForumTable
          forumId={forumId}
          filter={DiscussionFilter.EXCLUDE_DELETED}
          limit={THREAD_PAGE_SIZE}
          maxHeight="none"
          onClickLink={onClickThread}
          onIsEmptyChange={setIsEmpty}
        />
      </Box>
      {isEmpty && <DefaultThread />}
    </>
  )
}

/** What an empty forum shows: the Synapse forum's introductory thread, read-only, or a plain note if it can't load */
function DefaultThread() {
  const { data: thread, error } = useGetThreadBundle(DEFAULT_FORUM_THREAD_ID)
  const { data: body } = useGetThreadBody(thread, { enabled: !!thread })

  if (error) {
    return (
      <Typography variant="body1" sx={{ textAlign: 'center', py: 4 }}>
        {EMPTY_FORUM_TEXT}
      </Typography>
    )
  }
  if (!thread) {
    return null
  }
  return (
    <Paper variant="outlined" component="article" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <UserBadge userId={thread.createdBy} />
        <Typography variant="headline2" component="h4">
          {thread.title}
        </Typography>
        {body != null && (
          <MarkdownSynapse markdown={body} objectType={ObjectType.THREAD} />
        )}
        {/* A welcome note, so it reads as just posted whatever its real age, as in the web client */}
        <Typography variant="smallText1">posted {dayjs().fromNow()}</Typography>
      </Stack>
    </Paper>
  )
}
