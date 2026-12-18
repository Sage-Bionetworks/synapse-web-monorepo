import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useRestoreWikiPageVersion } from '@/synapse-queries/wiki/useWikiMutations'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'

export const RESTORE_WIKI_VERSION_TITLE = 'Restoration Warning'
export const RESTORE_WIKI_VERSION_MESSAGE =
  'Are you sure you want to replace the current version of this Wiki with this one?'

export type RestoreWikiVersionProps = {
  wikiPage: WikiPageReference
  /** The version the editor asked to restore; the confirmation is open while there is one. */
  version?: string
  /** Called when the confirmation closes, whether it was cancelled, failed or succeeded. */
  onClose: () => void
  /** Called once the version has been restored, which makes it the current version. */
  onRestored: () => void
}

/**
 * Asks the editor to confirm restoring an old version of a wiki page, then restores it. The error of a
 * failed restoration is shown where this is placed.
 */
export function RestoreWikiVersion(props: RestoreWikiVersionProps) {
  const { wikiPage, version, onClose, onRestored } = props
  const { mutate, isPending, error, reset } = useRestoreWikiPageVersion({
    onSuccess: () => {
      onClose()
      onRestored()
    },
    onError: () => onClose(),
  })

  return (
    <>
      {error && <ErrorBanner error={error} />}
      <ConfirmationDialog
        open={version !== undefined}
        title={RESTORE_WIKI_VERSION_TITLE}
        content={RESTORE_WIKI_VERSION_MESSAGE}
        confirmButtonProps={{ loading: isPending }}
        onConfirm={() => {
          reset()
          mutate({ wikiPage, wikiVersion: Number(version) })
        }}
        onCancel={() => {
          if (!isPending) {
            onClose()
          }
        }}
      />
    </>
  )
}

export default RestoreWikiVersion
