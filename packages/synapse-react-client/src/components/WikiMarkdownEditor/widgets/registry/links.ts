import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const BUTTON_LINK_WIDGET_LABEL = 'Button Link'
export const DETAILS_SUMMARY_WIDGET_LABEL =
  'Collapsible Section (Details/Summary)'
export const LINK_WIDGET_LABEL = 'Link'
export const REFERENCE_WIDGET_LABEL = 'Reference'
export const TABBED_TABLE_WIDGET_LABEL = 'Table: Paste tabular data'

/** Links, references, buttons, collapsible sections and pasted tables. Link, Collapsible Section and Table write markdown or HTML rather than a widget. */
export const LINKS_WIDGETS: Record<string, WikiWidgetRegistration> = {
  buttonlink: {
    label: BUTTON_LINK_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 2,
    Dialog: lazy(() => import('../dialogs/ButtonLinkWidgetDialog')),
  },
  summarydetails: {
    label: DETAILS_SUMMARY_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 3,
    Dialog: lazy(() => import('../dialogs/DetailsSummaryWidgetDialog')),
  },
  link: {
    label: LINK_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 12,
    Dialog: lazy(() => import('../dialogs/LinkWidgetDialog')),
  },
  reference: {
    label: REFERENCE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 14,
    Dialog: lazy(() => import('../dialogs/ReferenceWidgetDialog')),
  },
  tabbedtable: {
    label: TABBED_TABLE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 17,
    Dialog: lazy(() => import('../dialogs/TabbedTableWidgetDialog')),
  },
}
