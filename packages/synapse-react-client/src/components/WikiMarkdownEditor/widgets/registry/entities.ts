import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const ENTITY_LIST_WIDGET_LABEL = 'Entity List'
export const FILE_PREVIEW_WIDGET_LABEL = 'File Preview'
export const PROVENANCE_WIDGET_LABEL = 'Provenance Graph'

/** Widgets that show Synapse entities: a list of entities, a file's preview, and a provenance graph. */
export const ENTITIES_WIDGETS: Record<string, WikiWidgetRegistration> = {
  entitylist: {
    label: ENTITY_LIST_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 4,
    Dialog: lazy(() => import('../dialogs/EntityListWidgetDialog')),
  },
  preview: {
    label: FILE_PREVIEW_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 5,
    Dialog: lazy(() => import('../dialogs/PreviewWidgetDialog')),
  },
  provenance: {
    label: PROVENANCE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 13,
    Dialog: lazy(() => import('../dialogs/ProvenanceWidgetDialog')),
  },
}
