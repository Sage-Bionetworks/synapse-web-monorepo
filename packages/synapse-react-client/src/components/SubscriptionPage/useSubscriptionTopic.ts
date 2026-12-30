import { IconName } from '@/components/IconSvg/IconSvg'
import { useGetEntity } from '@/synapse-queries/entity/useEntity'
import { useGetForumMetadata } from '@/synapse-queries/forum/useForum'
import { useGetThreadBundle } from '@/synapse-queries/forum/useThread'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { SubscriptionObjectType } from '@sage-bionetworks/synapse-types'

/** The name of a data access submission topic; Synapse doesn't name these topics */
export const DATA_ACCESS_SUBMISSION_TOPIC_NAME = 'Notifications'

export type SubscriptionTopicDisplay = {
  icon: IconName
  /** Undefined until the topic's name has loaded */
  name?: string
  /** Where the topic is shown; undefined until loaded, or for topics with no page */
  href?: string
  error: SynapseClientError | null
}

/** How a topic a user may follow is shown: a forum by its project, a thread by its title, a data access submission by `Notifications` */
export function useSubscriptionTopic(
  objectId: string,
  objectType: SubscriptionObjectType,
): SubscriptionTopicDisplay {
  const isForum = objectType === SubscriptionObjectType.FORUM
  const isThread = objectType === SubscriptionObjectType.THREAD

  const { data: forum, error: forumError } = useGetForumMetadata(objectId, {
    enabled: isForum,
  })
  const { data: project, error: projectError } = useGetEntity(
    forum?.projectId,
    undefined,
    { enabled: isForum && !!forum },
  )
  const { data: thread, error: threadError } = useGetThreadBundle(objectId, {
    enabled: isThread,
  })

  switch (objectType) {
    case SubscriptionObjectType.FORUM:
      return {
        icon: 'dashboard',
        name: project?.name,
        href: forum ? getDiscussionPath(forum.projectId) : undefined,
        error: forumError ?? projectError,
      }
    case SubscriptionObjectType.THREAD:
      return {
        icon: 'discussion',
        name: thread?.title,
        href: thread
          ? getDiscussionPath(thread.projectId, { threadId: objectId })
          : undefined,
        error: threadError,
      }
    case SubscriptionObjectType.DATA_ACCESS_SUBMISSION:
    case SubscriptionObjectType.DATA_ACCESS_SUBMISSION_STATUS:
      return {
        icon: 'email',
        name: DATA_ACCESS_SUBMISSION_TOPIC_NAME,
        error: null,
      }
  }
}
