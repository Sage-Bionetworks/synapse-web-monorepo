import { formatDate } from '@/utils/functions/DateFormatter'
import { Typography } from '@mui/material'
import dayjs from 'dayjs'
import { ReactNode } from 'react'
import styles from './PendingTeamItemRow.module.scss'

export type PendingTeamItemRowProps = {
  /** Who requested to join, or who was invited */
  who: ReactNode
  message?: string
  createdOn?: string
  actions: ReactNode
}

/** A row of a team manager's pending join requests or invitations */
export default function PendingTeamItemRow({
  who,
  message,
  createdOn,
  actions,
}: PendingTeamItemRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.who}>{who}</div>
      <Typography variant="body1" className={styles.message}>
        {message}
      </Typography>
      {createdOn && (
        <Typography variant="body1" className={styles.createdOn}>
          {formatDate(dayjs(createdOn))}
        </Typography>
      )}
      <div className={styles.actions}>{actions}</div>
    </div>
  )
}
