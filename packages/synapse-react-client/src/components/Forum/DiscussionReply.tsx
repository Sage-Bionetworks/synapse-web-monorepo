import { useGetCurrentUserProfile } from '@/synapse-queries'
import { useDeleteReply, useGetReply } from '@/synapse-queries/forum/useReply'
import { formatDate } from '@/utils/functions/DateFormatter'
import { copyStringToClipboard } from '@/utils/functions/StringUtils'
import DeleteTwoTone from '@mui/icons-material/DeleteTwoTone'
import EditTwoTone from '@mui/icons-material/EditTwoTone'
import LinkTwoTone from '@mui/icons-material/LinkTwoTone'
import {
  DiscussionReplyBundle,
  ObjectType,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useEffect, useRef, useState } from 'react'
import MarkdownSynapse from '../Markdown/MarkdownSynapse'
import { SkeletonTable } from '../Skeleton/SkeletonTable'
import WarningDialog from '../SynapseForm/WarningDialog'
import { displayToast } from '../ToastMessage/ToastMessage'
import { UserBadge } from '../UserCard/UserBadge'
import CommandButton from './CommandButton'
import { REPLY_ID_PARAM_KEY } from './DiscussionConstants'
import styles from './DiscussionReply.module.scss'
import { ForumThreadEditor } from './ForumThreadEditor'

export const REPLY_LINK_COPIED_TEXT = 'Reply link copied to clipboard'
export const REPLY_DELETED_TOAST = {
  title: 'Reply deleted',
  message: 'A reply has been deleted.',
}

export type DiscussionReplyProps = {
  reply: DiscussionReplyBundle
  isReplyAuthorModerator?: boolean
  /** Whether the current user may delete the reply (the project's `canModerate` permission) */
  canModerate?: boolean
  /** Hides every command: the replies of a deleted thread can't be changed */
  isThreadDeleted?: boolean
}

export function DiscussionReply(props: DiscussionReplyProps) {
  const {
    reply,
    isReplyAuthorModerator = false,
    canModerate = false,
    isThreadDeleted = false,
  } = props
  const [showReplyModal, setShowReplyModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const { data: message, isLoading } = useGetReply(reply)
  const replyRef = useRef<HTMLDivElement>(null)

  const { mutate: deleteReply } = useDeleteReply({
    onSuccess: () => {
      setShowDeleteModal(false)
      displayToast(REPLY_DELETED_TOAST.message, 'info', {
        title: REPLY_DELETED_TOAST.title,
      })
    },
  })

  const isCurrentUserAuthor = reply.createdBy == currentUserProfile?.ownerId

  const onCopyLink = async () => {
    const baseUrl = `${window.location.origin}${window.location.pathname}`
    await copyStringToClipboard(`${baseUrl}?${REPLY_ID_PARAM_KEY}=${reply.id}`)
    displayToast(REPLY_LINK_COPIED_TEXT, 'info')
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const replyId = params.get(REPLY_ID_PARAM_KEY)
    let timerId: ReturnType<typeof setTimeout>
    if (replyId === reply.id && replyRef.current) {
      replyRef.current.style.transition = 'background-color 1s ease'
      replyRef.current.style.backgroundColor = '#fbf4e0'
      replyRef.current.style.borderColor = '#f4dda3'
      timerId = setTimeout(() => {
        if (replyRef.current) {
          replyRef.current.style.backgroundColor = '#f9f9f9'
          replyRef.current.style.borderColor = '#ccc'
        }
      }, 2000)
    }
    return () => {
      if (timerId) {
        clearTimeout(timerId)
      }
    }
  }, [reply.id])

  return (
    <div
      className="reply-container"
      id={`reply._${reply.id}`}
      ref={replyRef}
      role={'article'}
    >
      {isLoading ? (
        <SkeletonTable numCols={1} numRows={4} />
      ) : (
        message && (
          <>
            <div>
              <UserBadge
                userId={reply.createdBy}
                withAvatar={true}
                avatarSize="MEDIUM"
                showCardOnHover={true}
                showModeratorBadge={isReplyAuthorModerator}
              />
              <div className="message-body">
                <MarkdownSynapse
                  markdown={message}
                  objectType={ObjectType.REPLY}
                />
                <span>
                  posted {formatDate(dayjs(reply.createdOn), 'M/D/YYYY')}
                  {reply.isEdited ? <i>{' (Edited)'}</i> : null}
                </span>
                {!isThreadDeleted && (
                  <div className={styles.commands}>
                    <CommandButton
                      label="Copy link to this reply"
                      onClick={() => void onCopyLink()}
                    >
                      <LinkTwoTone />
                    </CommandButton>
                    {isCurrentUserAuthor && (
                      <CommandButton
                        label="Edit reply"
                        onClick={() => setShowReplyModal(true)}
                      >
                        <EditTwoTone />
                      </CommandButton>
                    )}
                    {canModerate && (
                      <CommandButton
                        label="Delete reply"
                        onClick={() => setShowDeleteModal(true)}
                      >
                        <DeleteTwoTone />
                      </CommandButton>
                    )}
                  </div>
                )}
              </div>
            </div>
            <ForumThreadEditor
              isReply={true}
              initialText={message}
              onClose={() => setShowReplyModal(false)}
              id={reply.id}
              isDialog={true}
              openDialog={showReplyModal}
            />
            <WarningDialog
              open={showDeleteModal}
              title="Confirm Deletion"
              content="Are you sure you want to delete this reply?"
              onCancel={() => setShowDeleteModal(false)}
              onConfirm={() =>
                deleteReply({
                  forumId: reply.forumId,
                  threadId: reply.threadId,
                  replyId: reply.id,
                })
              }
              confirmButtonColor="error"
              confirmButtonText="Delete"
            />
          </>
        )
      )}
    </div>
  )
}
