import { ReactNode } from 'react'
import { LEADERBOARD_WIDGET_LABEL } from '../registry/tables'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import QueryTableConfigDialog from './QueryTableConfigDialog'

export const LEADERBOARD_SERVICE_PREFIX = '/evaluation/submission/query?query='
export const LEADERBOARD_QUERY_PLACEHOLDER =
  'select objectId, createdOn, entityId, team, annotation1 from evaluation_12345'
// The submission query service returns QueryTableResults, so a leaderboard always reads its columns from them.
const LEADERBOARD_FIXED_PARAMS = { queryTableResults: 'true' }

/** Inserts or edits a `leaderboard`: a table of the results of an evaluation submission query. */
export default function LeaderboardWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <QueryTableConfigDialog
      {...props}
      title={LEADERBOARD_WIDGET_LABEL}
      widgetType="leaderboard"
      servicePrefix={LEADERBOARD_SERVICE_PREFIX}
      queryPlaceholder={LEADERBOARD_QUERY_PLACEHOLDER}
      fixedParams={LEADERBOARD_FIXED_PARAMS}
    />
  )
}
