import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const BIODALLIANCE_WIDGET_LABEL = 'Genome Browser'
export const PLOT_WIDGET_LABEL = 'Simple Plot'

/** Plots of Synapse table data and the genome browser. */
export const ADVANCED_WIDGETS: Record<string, WikiWidgetRegistration> = {
  biodalliance13: {
    label: BIODALLIANCE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 6,
    Dialog: lazy(() => import('../dialogs/BiodallianceWidgetDialog')),
  },
  plot: {
    label: PLOT_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 15,
    Dialog: lazy(() => import('../dialogs/PlotWidgetDialog')),
  },
}
