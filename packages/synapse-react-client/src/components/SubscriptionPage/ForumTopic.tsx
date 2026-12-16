import { useGetEntity } from '@/synapse-queries'
import { useGetForumMetadata } from '@/synapse-queries/forum/useForum'
import { useSubscription } from '@/synapse-queries/subscription/useSubscription'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import {
  Subscription,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import Topic from './Topic'

export type SubscriptionItemProps = {
  subscription: Subscription
}

export default function ForumTopic(props: SubscriptionItemProps) {
  const { subscription } = props

  const { data: forum } = useGetForumMetadata(subscription.objectId)
  const { data: project } = useGetEntity(forum?.projectId, undefined, {
    enabled: !!forum,
  })
  const { isSubscribed, isLoading, toggleSubscribed } = useSubscription(
    subscription.objectId,
    SubscriptionObjectType.FORUM,
  )

  const href = forum ? getDiscussionPath(forum.projectId) : undefined

  return (
    <Topic
      isLoading={isLoading}
      isSubscribed={isSubscribed}
      icon={'dashboard'}
      name={project?.name}
      nameHref={href}
      onToggleSubscribe={toggleSubscribed}
    />
  )
}
