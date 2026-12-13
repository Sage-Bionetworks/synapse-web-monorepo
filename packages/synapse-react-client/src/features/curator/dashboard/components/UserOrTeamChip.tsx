import { useUserOrTeam } from '@/components/UserOrTeamBadge/useUserOrTeam'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import { Chip, Skeleton } from '@mui/material'
import { TaskState } from '@sage-bionetworks/synapse-client'
import { UserGroupHeader } from '@sage-bionetworks/synapse-types'
import styles from './UserOrTeamChip.module.scss'

export type CurationTaskCardProps = {
  title: string
  description: string
  taskType: string
  assigneePrincipalIds: string[]
  taskState: TaskState
  onClickNextStep: () => void
}

export default function UserOrTeamChip(props: {
  principalId: string
  /** The principal's header, when the caller has fetched it, so the chip doesn't fetch it again. */
  userGroupHeader?: UserGroupHeader
}) {
  const { principalId } = props

  const { userGroupHeader, isLoading, IconComponent } = useUserOrTeam(
    principalId,
    props.userGroupHeader,
  )

  if (isLoading) {
    return <Skeleton width={125} height={30} />
  }

  if (!userGroupHeader) {
    return null
  }

  return (
    <Chip
      className={styles.chip}
      label={getPrincipalDisplayName(userGroupHeader, {
        showFullName: true,
        showUsername: false,
      })}
      avatar={<IconComponent avatarSize="SMALL" />}
    />
  )
}
