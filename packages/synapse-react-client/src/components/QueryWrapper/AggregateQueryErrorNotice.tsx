import { Box, Typography } from '@mui/material'
import { instanceOfBelowThresholdErrorResponse } from '@sage-bionetworks/synapse-client/generated/models/BelowThresholdErrorResponse'
import { AggregateQueryError } from '@/utils/functions/getAggregateQueryError'
import pluralize from 'pluralize'
import { useContext } from 'react'
import { QueryVisualizationContext } from '../QueryVisualizationWrapper/QueryVisualizationContext'

function getNoticeText(error: AggregateQueryError, units: string) {
  if (instanceOfBelowThresholdErrorResponse(error)) {
    const threshold = error.suppressionThreshold
    return {
      title:
        threshold === undefined
          ? `Too few ${units} match these filters`
          : `A minimum of ${threshold.toLocaleString()} ${units} is required`,
      description: `Broaden your filters to include more ${units}.`,
    }
  }
  return {
    title: 'Individual records are not available',
    description:
      'Your access to this data is limited to counts and charts, so individual records cannot be shown.',
  }
}

export type AggregateQueryErrorNoticeProps = {
  error: AggregateQueryError
  /** What the queried rows are, in the plural (e.g. "files and datasets"). Defaults to the pluralized unitDescription. */
  pluralUnitDescription?: string
}

/**
 * Explains a table query result that the server withheld from a caller with aggregate-only access. It is a normal
 * state, not an error: the query is valid, and the caller can adjust it.
 */
export function AggregateQueryErrorNotice(
  props: AggregateQueryErrorNoticeProps,
) {
  // Read the context directly: the notice can render outside a QueryVisualizationWrapper (e.g. from an ErrorBanner).
  const unitDescription =
    useContext(QueryVisualizationContext)?.unitDescription ?? 'result'
  const { title, description } = getNoticeText(
    props.error,
    props.pluralUnitDescription ?? pluralize(unitDescription),
  )
  return (
    <Box role="status" sx={{ textAlign: 'center', py: 4 }}>
      <Typography variant="headline3" component="p">
        {title}
      </Typography>
      <Typography variant="body1" sx={{ mt: 1 }}>
        {description}
      </Typography>
    </Box>
  )
}
