import {
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from '@/components/entity/page/EntityRefreshAlert'
import Refresh from '@mui/icons-material/Refresh'
import { Alert, Button } from '@mui/material'
import { useState } from 'react'

export type ForumCountAlertProps = {
  /** The latest count of threads or replies; undefined while it loads */
  count: number | undefined
  /** Loads the threads or replies again */
  onRefresh: () => void
}

/**
 * Remembers the first count it is given, and once a later count differs says the view is out of date, with a button
 * that refreshes it. Change its `key` after refreshing, so it remembers the refreshed count.
 */
export default function ForumCountAlert({
  count,
  onRefresh,
}: ForumCountAlertProps) {
  const [shownCount, setShownCount] = useState(count)
  // Adjusting state while rendering: the first count may arrive after mounting
  if (shownCount === undefined && count !== undefined) {
    setShownCount(count)
  }

  if (shownCount === undefined || count === undefined || count === shownCount) {
    return null
  }
  return (
    <Alert
      severity="info"
      action={
        <Button
          size="small"
          variant="outlined"
          startIcon={<Refresh />}
          onClick={onRefresh}
        >
          {REFRESH_TEXT}
        </Button>
      }
    >
      <strong>{OUT_OF_DATE_TEXT}</strong>
    </Alert>
  )
}
