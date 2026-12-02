import { formatQueryCount } from '@/utils/functions/queryCountUtils'
import { Typography } from '@mui/material'
import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import styles from './CohortBuilder.module.scss'

export const COHORT_COUNT_INDICATOR_PREFIX = 'Matching'

export type CohortCountProps = {
  queryMetadata: Pick<
    QueryResultBundle,
    'queryCount' | 'queryCountPostProcessingApplied'
  >
  /** The noun for the counted rows, already pluralized for the count, e.g. "participants". */
  unitLabel: string
  /**
   * When true, the count is shown as a prominent indicator in the portal's primary color, labeled
   * "Matching <unitLabel>", with extra space above and below it.
   */
  highlighted?: boolean
}

/** Shows the row count of a Cohort Builder query, e.g. "≈ 1,200 participants". */
export function CohortCount(props: CohortCountProps) {
  const { queryMetadata, unitLabel, highlighted = false } = props
  const formattedCount = formatQueryCount(queryMetadata)

  if (highlighted) {
    return (
      <Typography component="p" className={styles.countIndicator}>
        <span className={styles.countIndicatorValue}>{formattedCount}</span>{' '}
        <span className={styles.countIndicatorLabel}>
          {COHORT_COUNT_INDICATOR_PREFIX} {unitLabel}
        </span>
      </Typography>
    )
  }
  return (
    <Typography variant="body1" className={styles.count}>
      {formattedCount} {unitLabel}
    </Typography>
  )
}
