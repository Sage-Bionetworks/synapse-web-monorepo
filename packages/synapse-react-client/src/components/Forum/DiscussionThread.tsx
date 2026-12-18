import {
  useGetCurrentUserProfile,
  useGetEntityPermissions,
} from '@/synapse-queries'
import { useGetModerators } from '@/synapse-queries/forum/useForum'
import {
  useGetRepliesInfinite,
  useGetReplyBundle,
  useGetThreadReplyCount,
} from '@/synapse-queries/forum/useReply'
import {
  useDeleteThread,
  useGetThreadBody,
  useGetThreadBundle,
  usePinThread,
  useRestoreThread,
  useUnPinThread,
} from '@/synapse-queries/forum/useThread'
import { useSubscription } from '@/synapse-queries/subscription/useSubscription'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { formatDate } from '@/utils/functions/DateFormatter'
import ArrowBack from '@mui/icons-material/ArrowBack'
import DeleteTwoTone from '@mui/icons-material/DeleteTwoTone'
import EditTwoTone from '@mui/icons-material/EditTwoTone'
import PushPin from '@mui/icons-material/PushPin'
import RestoreFromTrash from '@mui/icons-material/RestoreFromTrash'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import {
  Alert,
  Box,
  Button,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { DiscussionFilter } from '@sage-bionetworks/synapse-client'
import {
  DiscussionReplyBundle,
  ObjectType,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { ErrorBanner } from '../error/ErrorBanner'
import MarkdownSynapse from '../Markdown/MarkdownSynapse'
import { SignInRequiredModal } from '../SignInRequiredModal/SignInRequiredModal'
import WarningDialog from '../SynapseForm/WarningDialog'
import { displayToast } from '../ToastMessage/ToastMessage'
import { UserBadge } from '../UserCard/UserBadge'
import CommandButton from './CommandButton'
import { DiscussionReply } from './DiscussionReply'
import ForumCountAlert from './ForumCountAlert'
import { ForumThreadEditor } from './ForumThreadEditor'
import { SubscribersModal } from './SubscribersModal'

export type DiscussionThreadProps = {
  threadId: string
  /** How many replies a page loads */
  limit: number
  /** Shown as the thread's message while it has no body */
  emptyBodyContent?: string
  /** Shows only this reply, highlighted, with a button to show all replies */
  replyId?: string
  /** Called to show every reply again when `replyId` is set ("Show all replies", or a change of the sort) */
  onShowAllReplies?: () => void
  /**
   * The absolute URL of a reply, copied by its copy-link command. Replies have no copy-link command without it: only
   * the host knows where it shows a reply.
   */
  getReplyUrl?: (replyId: string) => string
  /** Called once the thread has been deleted or restored, e.g. to show the thread list */
  onDeletedOrRestored?: () => void
  /**
   * Whether the current user may delete, restore, pin and unpin the thread and delete its replies
   * @default the current user's `canModerate` permission on the thread's project
   */
  canModerate?: boolean
}

export const DELETED_THREAD_TEXT = 'Deleted Thread'
export const SHOW_ALL_REPLIES_TEXT = 'Show all replies'
export const THREAD_TOAST: Record<
  'deleted' | 'restored',
  { title: string; message: string }
> = {
  deleted: { title: 'Thread deleted', message: 'A thread has been deleted.' },
  restored: {
    title: 'Thread restored',
    message: 'A thread has been restored.',
  },
}
const FOLLOWING_TEXT = 'You are following this topic. Click to stop following.'
const UNFOLLOWING_TEXT = 'You are not following this topic. Click to follow.'
const INPUT_PLACEHOLDER = 'Write a reply...'

type ReplyBoxProps = {
  threadId: string
  onSignInRequired: () => void
  onPosted: () => void
}

function ReplyBox({ threadId, onSignInRequired, onPosted }: ReplyBoxProps) {
  const { isAuthenticated } = useSynapseContext()
  const [showEditor, setShowEditor] = useState(false)
  if (showEditor) {
    return (
      <ForumThreadEditor
        id={threadId}
        isReply={true}
        onSaved={onPosted}
        onClose={() => setShowEditor(false)}
        isDialog={false}
      />
    )
  }
  return (
    <TextField
      fullWidth
      placeholder={INPUT_PLACEHOLDER}
      onClick={() => {
        if (isAuthenticated) {
          setShowEditor(true)
        } else {
          onSignInRequired()
        }
      }}
    />
  )
}

export function DiscussionThread(props: DiscussionThreadProps) {
  const {
    threadId,
    limit,
    emptyBodyContent,
    replyId,
    onShowAllReplies,
    getReplyUrl,
    onDeletedOrRestored,
    canModerate: canModerateProp,
  } = props
  const defaultMargin = '16px'

  const { isAuthenticated, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const [orderByDatePosted, setOrderByDatePosted] = useState(true)
  const [showThreadModal, setShowThreadModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showSignInModal, setShowSignInModal] = useState(false)
  const [showRestoreModal, setShowRestoreModal] = useState(false)
  const [showSubscriberModal, setShowSubscriberModal] = useState(false)
  // Remounts the count alert after a refresh or the user's own reply change, so it compares later counts with the
  // current one
  const [refreshCount, setRefreshCount] = useState(0)
  const resetCountAlert = () => setRefreshCount(count => count + 1)

  const { data: threadData, error: threadError } = useGetThreadBundle(threadId)
  const { data: threadBody } = useGetThreadBody(threadData, {
    enabled: !!threadData,
  })
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const { data: permissions } = useGetEntityPermissions(
    threadData?.projectId ?? '',
    { enabled: canModerateProp === undefined && !!threadData },
  )
  const canModerate = canModerateProp ?? permissions?.canModerate ?? false
  const isDeleted = threadData?.isDeleted ?? false

  const { data: moderatorList } = useGetModerators(threadData?.forumId ?? '', {
    enabled: Boolean(threadData?.forumId),
  })

  const { subscription, toggleSubscribed, isLoading } = useSubscription(
    threadId,
    SubscriptionObjectType.THREAD,
  )
  const { mutate: pinThread } = usePinThread()
  const { mutate: unpinThread } = useUnPinThread()
  const { mutate: deleteThread } = useDeleteThread({
    onSuccess: () => {
      setShowDeleteModal(false)
      displayToast(THREAD_TOAST.deleted.message, 'info', {
        title: THREAD_TOAST.deleted.title,
      })
      onDeletedOrRestored?.()
    },
  })
  const { mutate: restoreThread } = useRestoreThread({
    onSuccess: () => {
      setShowRestoreModal(false)
      displayToast(THREAD_TOAST.restored.message, 'info', {
        title: THREAD_TOAST.restored.title,
      })
      onDeletedOrRestored?.()
    },
  })

  const { data: replyCount } = useGetThreadReplyCount(
    threadId,
    DiscussionFilter.NO_FILTER,
  )

  const {
    data: replyData,
    hasNextPage,
    fetchNextPage,
  } = useGetRepliesInfinite(
    threadId,
    orderByDatePosted,
    limit,
    undefined,
    undefined,
    { enabled: !replyId },
  )
  const { data: linkedReply } = useGetReplyBundle(threadId, replyId ?? '', {
    enabled: !!replyId,
  })

  const replies: DiscussionReplyBundle[] = useMemo(() => {
    if (replyId) {
      return linkedReply ? [linkedReply] : []
    }
    return replyData?.pages.flatMap(page => page.results) ?? []
  }, [replyId, linkedReply, replyData])

  const isCurrentUserAuthor =
    threadData?.createdBy == currentUserProfile?.ownerId
  const isAuthorModerator = moderatorList?.includes(threadData?.createdBy ?? '')

  function handleFollowBtn() {
    if (isAuthenticated) {
      toggleSubscribed()
    } else {
      setShowSignInModal(true)
    }
  }

  function onSortChange(datePosted: boolean) {
    setOrderByDatePosted(datePosted)
    if (replyId) {
      onShowAllReplies?.()
    }
  }

  async function onRefresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: keyFactory.getThreadQueryKey(threadId),
      }),
      queryClient.invalidateQueries({
        queryKey: keyFactory.getAllRepliesQueryKey(threadId),
      }),
    ])
    resetCountAlert()
  }

  if (threadError) {
    return <ErrorBanner error={threadError} />
  }

  return (
    <div className="DiscussionThread" role={'article'}>
      <ForumCountAlert
        key={refreshCount}
        count={replyCount}
        onRefresh={() => void onRefresh()}
      />
      {isDeleted && (
        <Alert severity="warning" icon={false} sx={{ mb: 2 }}>
          {DELETED_THREAD_TEXT}
        </Alert>
      )}
      {threadData && (
        <Box sx={{ mb: 2, textAlign: 'right' }}>
          <Typography component={'span'} sx={{ mr: 1 }}>
            Sort:
          </Typography>
          <ToggleButtonGroup
            color={'primary'}
            exclusive
            value={orderByDatePosted ? 'datePosted' : 'mostRecent'}
          >
            <ToggleButton
              value={'datePosted'}
              onClick={() => onSortChange(true)}
            >
              Date Posted
            </ToggleButton>
            <ToggleButton
              value={'mostRecent'}
              onClick={() => onSortChange(false)}
            >
              Most Recent
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      )}
      {threadData && (threadBody !== undefined || emptyBodyContent) && (
        <>
          <UserBadge
            userId={threadData.createdBy}
            withAvatar={true}
            avatarSize="MEDIUM"
            showCardOnHover={true}
            showModeratorBadge={isAuthorModerator}
          />
          <Box
            sx={theme => ({
              [theme.breakpoints.down('sm')]: {
                display: 'flex',
                flexDirection: 'column-reverse',
                marginBottom: defaultMargin,
                marginTop: defaultMargin,
                '.SubscribersModal': {
                  justifyContent: 'flex-start',
                  marginBottom: defaultMargin,
                },
              },
            })}
          >
            <Typography sx={{ marginTop: '4px' }} variant="headline2">
              {threadData.title}
            </Typography>
            <SubscribersModal
              id={threadId}
              objectType={SubscriptionObjectType.THREAD}
              showModal={showSubscriberModal}
              handleModal={setShowSubscriberModal}
            />
          </Box>
          <div>
            <MarkdownSynapse
              markdown={threadBody || emptyBodyContent}
              objectType={ObjectType.THREAD}
            />
          </div>
          <span>
            posted {formatDate(dayjs(threadData.createdOn), 'M/D/YYYY')}
            {threadData.isEdited ? <i>{' (Edited)'}</i> : null}
          </span>
          <ForumThreadEditor
            isReply={false}
            initialText={threadBody}
            onClose={() => setShowThreadModal(false)}
            initialTitle={threadData.title}
            id={threadId}
            isDialog={true}
            openDialog={showThreadModal}
          />
        </>
      )}
      {threadData && (
        <Box
          sx={{
            float: 'right',
            margin: { xs: '8px 0', sm: '0 24px 0 0' },
          }}
        >
          {isDeleted ? (
            canModerate && (
              <CommandButton
                label="Restore deleted thread"
                onClick={() => setShowRestoreModal(true)}
              >
                <RestoreFromTrash />
              </CommandButton>
            )
          ) : (
            <>
              <CommandButton
                label={subscription ? 'Unfollow thread' : 'Follow thread'}
                tooltip={subscription ? FOLLOWING_TEXT : UNFOLLOWING_TEXT}
                disabled={isAuthenticated && isLoading}
                onClick={handleFollowBtn}
              >
                {subscription ? <Visibility /> : <VisibilityOff />}
              </CommandButton>
              {isCurrentUserAuthor && (
                <CommandButton
                  label="Edit thread"
                  onClick={() => setShowThreadModal(true)}
                >
                  <EditTwoTone />
                </CommandButton>
              )}
              {canModerate && (
                <>
                  <CommandButton
                    label="Delete thread"
                    onClick={() => setShowDeleteModal(true)}
                  >
                    <DeleteTwoTone />
                  </CommandButton>
                  {threadData.isPinned ? (
                    <CommandButton
                      label="Unpin thread"
                      onClick={() => unpinThread(threadData)}
                    >
                      <PushPin color="error" />
                    </CommandButton>
                  ) : (
                    <CommandButton
                      label="Pin thread"
                      onClick={() => pinThread(threadData)}
                    >
                      <PushPin />
                    </CommandButton>
                  )}
                </>
              )}
            </>
          )}
        </Box>
      )}
      {threadData && !isDeleted && (
        <Box sx={{ mt: 2, mb: 3 }}>
          <ReplyBox
            threadId={threadId}
            onSignInRequired={() => setShowSignInModal(true)}
            onPosted={resetCountAlert}
          />
        </Box>
      )}
      {replyId && (
        <Button
          variant="outlined"
          onClick={onShowAllReplies}
          startIcon={<ArrowBack />}
          sx={{ padding: '2px 8px', marginBottom: '12px' }}
        >
          <Typography variant="smallText2">{SHOW_ALL_REPLIES_TEXT}</Typography>
        </Button>
      )}
      <div>
        {replies.map(reply => (
          <DiscussionReply
            key={reply.id}
            reply={reply}
            replyUrl={getReplyUrl?.(reply.id)}
            canModerate={canModerate}
            isThreadDeleted={isDeleted}
            isHighlighted={reply.id === replyId}
            isReplyAuthorModerator={moderatorList?.includes(reply.createdBy)}
            onDeleted={resetCountAlert}
          />
        ))}
      </div>
      {replies.length > 0 && !isDeleted && (
        <Box
          sx={theme => ({
            mt: 2,
            mb: 3,
            [theme.breakpoints.down('sm')]: {
              MarkdownEditor: {
                display: 'block',
              },
            },
          })}
        >
          <ReplyBox
            threadId={threadId}
            onSignInRequired={() => setShowSignInModal(true)}
            onPosted={resetCountAlert}
          />
        </Box>
      )}
      {!replyId && hasNextPage && (
        <Button variant="outlined" onClick={() => void fetchNextPage()}>
          Show more results
        </Button>
      )}
      <WarningDialog
        open={showDeleteModal}
        title="Confirm Deletion"
        content="Are you sure you want to delete this thread?"
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={() => threadData && deleteThread(threadData)}
        confirmButtonColor="error"
        confirmButtonText="Delete"
      />
      <WarningDialog
        open={showRestoreModal}
        title="Confirm Restoration"
        content="Are you sure you want to restore this thread?"
        onCancel={() => setShowRestoreModal(false)}
        onConfirm={() => threadData && restoreThread(threadData)}
        confirmButtonColor="info"
        confirmButtonText="Restore"
      />
      <SignInRequiredModal
        open={showSignInModal}
        onHide={() => setShowSignInModal(false)}
        hasCancelButton={false}
      />
    </div>
  )
}

export default DiscussionThread
