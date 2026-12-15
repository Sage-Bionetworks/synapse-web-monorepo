import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const PLOT_WIDGET_LABEL = 'Simple Plot'

/** Plots of Synapse table data. */
export const ADVANCED_WIDGETS: Record<string, WikiWidgetRegistration> = {
  plot: {
    label: PLOT_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 15,
    Dialog: lazy(() => import('../dialogs/PlotWidgetDialog')),
  },
}
