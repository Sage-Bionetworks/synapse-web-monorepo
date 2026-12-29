import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { createContext, useContext } from 'react'
import type {
  MarkdownEditorHandle,
  MarkdownEditorSelection,
} from '../Markdown/MarkdownEditor'
import type { WikiWidgetAttachmentChanges } from './widgets/WikiWidgetDialogProps'

/** What the wiki editor offers the toolbar extensions (insert menu, widget dialogs) rendered inside it. */
export type WikiMarkdownEditorContextType = {
  /** The page being edited, for dialogs that list or upload its attachments */
  wikiPage: WikiPageReference
  /** The unsaved markdown */
  markdown: string
  /** The editor's cursor or selection in the unsaved markdown, as the user or the last edit left it */
  selection: MarkdownEditorSelection
  /** Edits the unsaved markdown at the editor's cursor */
  editor: MarkdownEditorHandle
  /** Records attachment changes; they are saved with the page */
  updateAttachments: (changes: WikiWidgetAttachmentChanges) => void
}

export const WikiMarkdownEditorContext =
  createContext<WikiMarkdownEditorContextType | null>(null)

/** The wiki editor that renders the calling component. */
export function useWikiMarkdownEditorContext(): WikiMarkdownEditorContextType {
  const context = useContext(WikiMarkdownEditorContext)
  if (!context) {
    throw new Error(
      'useWikiMarkdownEditorContext must be used inside a WikiMarkdownEditor',
    )
  }
  return context
}
