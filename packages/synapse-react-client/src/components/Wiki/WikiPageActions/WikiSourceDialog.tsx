import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetWikiPage } from '@/synapse-queries/wiki/useWiki'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import styles from './WikiSourceDialog.module.scss'

export const WIKI_SOURCE_TITLE = 'Wiki Source'

export type WikiSourceDialogProps = {
  wikiPage: WikiPageReference
  onClose: () => void
}

/** Shows a wiki page's markdown, read-only. */
export default function WikiSourceDialog(props: WikiSourceDialogProps) {
  const { wikiPage, onClose } = props
  const { data: page, error } = useGetWikiPage(wikiPage)

  let content = <SynapseSpinner />
  if (error) {
    content = <ErrorBanner error={error} />
  } else if (page) {
    content = <pre className={styles.source}>{page.markdown}</pre>
  }

  return (
    <ConfirmationDialog
      open
      title={WIKI_SOURCE_TITLE}
      maxWidth="lg"
      fullWidth
      content={content}
      hasCancelButton={false}
      onCancel={onClose}
      onConfirm={onClose}
    />
  )
}
