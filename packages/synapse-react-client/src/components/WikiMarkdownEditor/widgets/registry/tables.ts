import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const LEADERBOARD_WIDGET_LABEL = 'Leaderboard'
export const QUERY_TABLE_WIDGET_LABEL = 'Table: Query on Files/Folders'

/** Tables of Synapse query results: query tables and leaderboards. */
export const TABLES_WIDGETS: Record<string, WikiWidgetRegistration> = {
  leaderboard: {
    label: LEADERBOARD_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 11,
    Dialog: lazy(() => import('../dialogs/LeaderboardWidgetDialog')),
  },
  querytable: {
    label: QUERY_TABLE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 19,
    gate: 'hiddenFromMenu',
    Dialog: lazy(() => import('../dialogs/QueryTableWidgetDialog')),
  },
}
