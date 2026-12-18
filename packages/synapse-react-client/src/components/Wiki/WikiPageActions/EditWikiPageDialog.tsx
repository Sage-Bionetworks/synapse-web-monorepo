import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import WikiWidgetInsertMenu from '@/components/WikiMarkdownEditor/widgets/WikiWidgetInsertMenu'
import WikiMarkdownEditor, {
  EDIT_WIKI_TITLE,
} from '@/components/WikiMarkdownEditor/WikiMarkdownEditor'
import { useGetWikiPage } from '@/synapse-queries/wiki/useWiki'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'

export type EditWikiPageDialogProps = {
  wikiPage: WikiPageReference
  /** Shows the editor's "Delete Page" button */
  onDelete?: () => void
  /** Called when the user saves or cancels */
  onClose: () => void
}

/** Edits a wiki page in the wiki editor, with its widget menus, once its current version has been read. */
export default function EditWikiPageDialog(props: EditWikiPageDialogProps) {
  const { wikiPage, onDelete, onClose } = props
  // The editor saves over the version it opened with, so that is read again rather than taken from the cache; once it
  // is open, the page is not read again under the user's changes
  const {
    data: page,
    error,
    isFetchedAfterMount,
  } = useGetWikiPage(wikiPage, {
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  })

  if (page && isFetchedAfterMount) {
    return (
      <WikiMarkdownEditor
        open
        ownerObjectType={wikiPage.ownerObjectType}
        ownerObjectId={wikiPage.ownerObjectId}
        wikiPage={page}
        insertMenu={<WikiWidgetInsertMenu />}
        // Previews the headings as WikiPage shows them
        plainHeadings
        onDelete={onDelete}
        onSave={onClose}
        onCancel={onClose}
      />
    )
  }
  return (
    <DialogBase
      open
      title={EDIT_WIKI_TITLE}
      maxWidth="xl"
      fullWidth
      content={error ? <ErrorBanner error={error} /> : <SynapseSpinner />}
      onCancel={onClose}
    />
  )
}
