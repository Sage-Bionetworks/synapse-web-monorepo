import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const LEADERBOARD_WIDGET_LABEL = 'Leaderboard'
export const SYNAPSE_TABLE_WIDGET_LABEL = 'Table: Query on a Synapse Table/View'
export const QUERY_TABLE_WIDGET_LABEL = 'Table: Query on Files/Folders'
export const SUPER_TABLE_WIDGET_LABEL = 'Synapse API SuperTable'

/** Tables of Synapse query and API results. */
export const TABLES_WIDGETS: Record<string, WikiWidgetRegistration> = {
  leaderboard: {
    label: LEADERBOARD_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 11,
    Dialog: lazy(() => import('../dialogs/LeaderboardWidgetDialog')),
  },
  synapsetable: {
    label: SYNAPSE_TABLE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 18,
    Dialog: lazy(() => import('../dialogs/SynapseTableWidgetDialog')),
  },
  querytable: {
    label: QUERY_TABLE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 19,
    gate: 'hiddenFromMenu',
    Dialog: lazy(() => import('../dialogs/QueryTableWidgetDialog')),
  },
  supertable: {
    label: SUPER_TABLE_WIDGET_LABEL,
    menu: 'atInsert',
    menuOrder: 6,
    Dialog: lazy(() => import('../dialogs/SuperTableWidgetDialog')),
  },
}
