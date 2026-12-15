import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import type { ComponentType, LazyExoticComponent } from 'react'

/** File handles a widget dialog attached to or detached from the page, which the editor saves with it. */
export type WikiWidgetAttachmentChanges = {
  added?: string[]
  removed?: string[]
}

/** What the wiki editor gives a widget's insert/edit dialog. */
export type WikiWidgetDialogProps = {
  open: boolean
  /** The params of the widget being edited, or undefined for a new widget */
  initialParams?: Record<string, string>
  /** The type of the widget being edited, for dialogs that edit several (e.g. `youtube` and `vimeo` in the video dialog) */
  widgetType?: string
  /** The page being edited */
  wikiPage: WikiPageReference
  /** Markup to put in place of the widget, or at the cursor: usually a widget's `${…}`, plain markdown for link-like widgets */
  onApply: (markup: string, attachments?: WikiWidgetAttachmentChanges) => void
  onCancel: () => void
}

/** Where a widget appears in the editor's menus, and the dialog that writes it. */
export type WikiWidgetRegistration = {
  /** The dialog's title and the menu text, as SynapseWebClient labelled them */
  label: string
  /** The Insert menu, or the "@ Insert" menu that SynapseWebClient showed behind a feature flag */
  menu: 'insert' | 'atInsert'
  /** The widget's position in its menu, as in SynapseWebClient */
  menuOrder: number
  /** Who sees the menu item: ACT members only, or nobody (the dialog still opens to edit an existing widget) */
  gate?: 'act' | 'hiddenFromMenu'
  Dialog: LazyExoticComponent<ComponentType<WikiWidgetDialogProps>>
  /** Other widget types this dialog edits */
  alsoEdits?: string[]
}
