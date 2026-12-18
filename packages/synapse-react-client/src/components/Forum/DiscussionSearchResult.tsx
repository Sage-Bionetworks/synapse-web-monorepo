import { ErrorBanner } from '@/components/error/ErrorBanner'
import IconSvg from '@/components/IconSvg/IconSvg'
import { SkeletonParagraph } from '@/components/Skeleton/SkeletonParagraph'
import { SmartLink } from '@/components/SmartLink/SmartLink'
import { UserBadge } from '@/components/UserCard/UserBadge'
import {
  useGetReply,
  useGetReplyBundle,
} from '@/synapse-queries/forum/useReply'
import {
  useGetThreadBody,
  useGetThreadBundle,
} from '@/synapse-queries/forum/useThread'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  DiscussionLocation,
  getDiscussionPath,
} from '@/utils/places/DiscussionPlaceToken'
import { Box, Skeleton, Typography } from '@mui/material'
import {
  DiscussionReplyBundle,
  DiscussionThreadBundle,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { ReactNode } from 'react'

export type DiscussionSearchResultProps = {
  threadId: string
  replyId?: string
  /** The path of a location in the result's forum; defaults to its Synapse discussion path */
  getPath?: (location: DiscussionLocation) => string
}

function SearchResultMessage({
  message,
  isLoading,
}: {
  message: string | undefined
  isLoading: boolean
}) {
  if (isLoading) {
    return <SkeletonParagraph numRows={2} />
  }
  return (
    <Typography variant="body1" gutterBottom>
      {message}
    </Typography>
  )
}

function ThreadMessage({ thread }: { thread: DiscussionThreadBundle }) {
  const { data, isLoading } = useGetThreadBody(thread)
  return <SearchResultMessage message={data} isLoading={isLoading} />
}

function ReplyMessage({ reply }: { reply: DiscussionReplyBundle }) {
  const { data, isLoading } = useGetReply(reply)
  return <SearchResultMessage message={data} isLoading={isLoading} />
}

/** A thread or a reply that matched a forum search, linking to it in its forum */
export default function DiscussionSearchResult({
  threadId,
  replyId,
  getPath,
}: DiscussionSearchResultProps): ReactNode {
  const {
    data: thread,
    isLoading: isLoadingThread,
    error: threadError,
  } = useGetThreadBundle(threadId)
  const {
    data: reply,
    isLoading: isLoadingReply,
    error: replyError,
  } = useGetReplyBundle(threadId, replyId ?? '', { enabled: !!replyId })

  const error = threadError ?? replyError
  if (error) {
    return <ErrorBanner error={error} />
  }

  const isLoading = isLoadingThread || (!!replyId && isLoadingReply)
  const post = reply ?? thread
  const resultLocation: DiscussionLocation = { threadId, replyId: reply?.id }
  const resultPath = getPath
    ? getPath(resultLocation)
    : thread && getDiscussionPath(thread.projectId, resultLocation)

  return (
    <div className="search-result-container">
      <Box sx={{ display: 'grid', gridTemplateColumns: '40px auto' }}>
        <div>
          {isLoading ? (
            <Skeleton variant="circular" width="30px" height="30px" />
          ) : (
            <IconSvg icon={replyId ? 'replyTwoTone' : 'chatTwoTone'} />
          )}
        </div>
        <div>
          {isLoading || !thread || !post || !resultPath ? (
            <SkeletonParagraph numRows={4} />
          ) : (
            <>
              <Typography variant="headline3" gutterBottom>
                <SmartLink href={resultPath}>{thread.title}</SmartLink>
              </Typography>
              <div className="truncated">
                {reply ? (
                  <ReplyMessage reply={reply} />
                ) : (
                  <ThreadMessage thread={thread} />
                )}
              </div>
              <div className="search-result-footer">
                {reply ? 'Reply' : 'Thread'} by{' '}
                <UserBadge userId={post.createdBy} />{' '}
                {formatDate(dayjs(post.createdOn))}
              </div>
            </>
          )}
        </div>
      </Box>
    </div>
  )
}
