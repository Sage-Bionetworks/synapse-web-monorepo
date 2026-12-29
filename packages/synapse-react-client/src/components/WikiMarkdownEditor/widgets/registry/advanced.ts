import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const BIODALLIANCE_WIDGET_LABEL = 'Genome Browser'
export const PLOT_WIDGET_LABEL = 'Simple Plot'
export const CYTOSCAPE_WIDGET_LABEL = 'Cytoscape JS Graph'
export const IFRAME_WIDGET_LABEL = 'External Website'
export const SYNAPSE_FORM_WIDGET_LABEL = 'Synapse Form'

/** Plots, the genome browser, network graphs, external sites and table forms. */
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
  cytoscapeJs25: {
    label: CYTOSCAPE_WIDGET_LABEL,
    menu: 'atInsert',
    menuOrder: 3,
    Dialog: lazy(() => import('../dialogs/CytoscapeWidgetDialog')),
  },
  iframe: {
    label: IFRAME_WIDGET_LABEL,
    menu: 'atInsert',
    menuOrder: 4,
    Dialog: lazy(() => import('../dialogs/IFrameWidgetDialog')),
  },
  synapseForm: {
    label: SYNAPSE_FORM_WIDGET_LABEL,
    menu: 'atInsert',
    menuOrder: 7,
    Dialog: lazy(() => import('../dialogs/SynapseFormWidgetDialog')),
  },
}
