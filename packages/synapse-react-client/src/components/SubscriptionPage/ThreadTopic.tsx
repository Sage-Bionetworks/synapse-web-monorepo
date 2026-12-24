import { useGetThreadBundle } from '@/synapse-queries/forum/useThread'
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

export default function SubscriptionItem(props: SubscriptionItemProps) {
  const { subscription } = props

  const { data: threadData } = useGetThreadBundle(subscription.objectId)
  const { isSubscribed, isLoading, toggleSubscribed } = useSubscription(
    subscription.objectId,
    SubscriptionObjectType.THREAD,
  )

  const href = threadData
    ? getDiscussionPath(threadData.projectId, {
        threadId: subscription.objectId,
      })
    : undefined

  return (
    <Topic
      isLoading={isLoading}
      isSubscribed={isSubscribed}
      icon={'discussion'}
      name={threadData?.title}
      nameHref={href}
      onToggleSubscribe={toggleSubscribed}
    />
  )
}
