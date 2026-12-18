import DiscussionThread, {
  DiscussionThreadProps,
} from '@/components/Forum/DiscussionThread'
import { useNativeSearchParams } from '@/utils/hooks/useNativeSearchParams'

/** The query parameter naming the reply GWT shows and copies links to; GWT drops replies named in the place token */
export const GWT_REPLY_ID_PARAMETER = 'replyid'

/**
 * What SWC renders as `SRC.SynapseComponents.DiscussionThread`: a thread that shows the reply `?replyid=` names, and
 * copies reply links of that form.
 */
export default function GwtDiscussionThread(props: DiscussionThreadProps) {
  const [replyId, setReplyId] = useNativeSearchParams(GWT_REPLY_ID_PARAMETER)
  return (
    <DiscussionThread
      replyId={replyId ?? undefined}
      onShowAllReplies={() => setReplyId(null)}
      getReplyUrl={id =>
        `${window.location.origin}${window.location.pathname}?${GWT_REPLY_ID_PARAMETER}=${id}`
      }
      {...props}
    />
  )
}
