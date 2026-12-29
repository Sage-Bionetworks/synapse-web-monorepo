import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useGetAccessApprovalNotifications } from '@/synapse-queries/dataaccess/useActReview'
import { formatDate } from '@/utils/functions/DateFormatter'
import { Stack, Typography } from '@mui/material'
import dayjs from 'dayjs'
import { useMemo } from 'react'

export const NOTIFICATIONS_TITLE = 'Notifications'
export const NO_NOTIFICATIONS_FOUND_TEXT = 'No notifications found.'

export type AccessApprovalNotificationsDialogProps = {
  open: boolean
  accessRequirementId: string
  accessorIds: string[]
  onClose: () => void
}

/** The notifications Synapse sent an accessor group's accessors about their approval for an access requirement */
export default function AccessApprovalNotificationsDialog({
  open,
  accessRequirementId,
  accessorIds,
  onClose,
}: AccessApprovalNotificationsDialogProps) {
  const request = useMemo(
    () => ({
      requirementId: Number(accessRequirementId),
      recipientIds: accessorIds.map(Number),
    }),
    [accessRequirementId, accessorIds],
  )
  const { data, isLoading, error } = useGetAccessApprovalNotifications(
    request,
    { enabled: open },
  )
  const notifications = data?.results ?? []

  let content
  if (error) {
    content = <ErrorBanner error={error} />
  } else if (isLoading) {
    content = <SynapseSpinner />
  } else if (notifications.length === 0) {
    content = <Typography>{NO_NOTIFICATIONS_FOUND_TEXT}</Typography>
  } else {
    content = (
      <Stack sx={{ gap: 1 }}>
        {notifications.map(notification => (
          <Stack
            key={`${notification.recipientId}-${notification.notificationType}-${notification.sentOn}`}
            direction="row"
            sx={{ alignItems: 'center', gap: 1.25 }}
          >
            <Typography component="span">
              {notification.sentOn
                ? `${formatDate(dayjs(notification.sentOn))} :`
                : ''}
            </Typography>
            <UserBadge userId={String(notification.recipientId)} />
            <Typography component="span">
              {notification.notificationType}
            </Typography>
          </Stack>
        ))}
      </Stack>
    )
  }

  return (
    <DialogBase
      open={open}
      title={NOTIFICATIONS_TITLE}
      content={content}
      onCancel={onClose}
      hasCloseButton
    />
  )
}
