import {
  useGetSubscriberCount,
  useGetSubscribersInfinite,
} from '@/synapse-queries/subscription/useSubscription'
import { Button, Link, Stack } from '@mui/material'
import { SubscriptionObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import { ConfirmationDialog } from '../ConfirmationDialog/ConfirmationDialog'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import { ErrorBanner } from '../error/ErrorBanner'
import { UserBadge } from '../UserCard/UserBadge'

export const FOLLOWERS_TITLE = 'Followers'
export const LOAD_MORE_FOLLOWERS_TEXT = 'Load more'

export type SubscribersModalProps = {
  id: string
  objectType: SubscriptionObjectType
  showModal: boolean
  handleModal: (a: boolean) => void
}

/**
 * A "Followers (N)" link to a dialog listing who follows the topic, a page at a time. Hidden while nobody follows it;
 * shown without a number when the count can't be loaded.
 */
export function SubscribersModal({
  id,
  objectType,
  showModal,
  handleModal,
}: SubscribersModalProps) {
  const topic = useMemo(() => ({ objectId: id, objectType }), [id, objectType])
  const { data: count, error: countError } = useGetSubscriberCount(topic)

  if (!countError && !count) {
    return null
  }
  return (
    <div className="SubscribersModal">
      <Link component="button" onClick={() => handleModal(true)}>
        {countError ? FOLLOWERS_TITLE : `${FOLLOWERS_TITLE} (${count})`}
      </Link>
      <ConfirmationDialog
        open={showModal}
        onCancel={() => handleModal(false)}
        title={FOLLOWERS_TITLE}
        content={showModal && <SubscriberList topic={topic} />}
        onConfirm={() => handleModal(false)}
        hasCancelButton={false}
      />
    </div>
  )
}

function SubscriberList({
  topic,
}: {
  topic: { objectId: string; objectType: SubscriptionObjectType }
}) {
  const {
    data,
    error,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetSubscribersInfinite(topic)
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (isLoading) {
    return <SynapseSpinner />
  }
  const subscribers = data?.pages.flatMap(page => page.subscribers ?? []) ?? []
  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      {subscribers.map(user => (
        <UserBadge key={user} userId={user} showCardOnHover />
      ))}
      {hasNextPage && (
        <Button
          variant="outlined"
          loading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {LOAD_MORE_FOLLOWERS_TEXT}
        </Button>
      )}
    </Stack>
  )
}
