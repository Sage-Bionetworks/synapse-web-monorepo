import { useSubscription } from '@/synapse-queries/subscription/useSubscription'
import {
  Subscription,
  SubscriptionObjectType,
} from '@sage-bionetworks/synapse-types'
import Topic from './Topic'
import { useSubscriptionTopic } from './useSubscriptionTopic'

export type SubscriptionItemProps = {
  subscription: Subscription
}

/**
 * Simple discriminator component that maps a {@link Subscription} rendered on the {@link SubscriptionPage} to
 * a {@link Topic} component
 * @param props
 * @constructor
 */
export default function SubscriptionItem(props: SubscriptionItemProps) {
  const { subscription } = props

  switch (subscription.objectType) {
    case SubscriptionObjectType.FORUM:
    case SubscriptionObjectType.THREAD:
      return <FollowedTopic subscription={subscription} />
    default:
      console.warn(
        `Subscription type ${props.subscription.objectType} not supported in UI`,
      )
      return <></>
  }
}

function FollowedTopic({ subscription }: SubscriptionItemProps) {
  const { objectId, objectType } = subscription
  const { icon, name, href } = useSubscriptionTopic(objectId, objectType)
  const { isSubscribed, isLoading, toggleSubscribed } = useSubscription(
    objectId,
    objectType,
  )

  return (
    <Topic
      isLoading={isLoading}
      isSubscribed={isSubscribed}
      icon={icon}
      name={name}
      nameHref={href}
      onToggleSubscribe={toggleSubscribed}
    />
  )
}
