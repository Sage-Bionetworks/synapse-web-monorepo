import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { isValidWikiWidgetUrl } from '@/components/WikiMarkdownEditor/widgets/dialogs/wikiWidgetValidators'
import { Stack, TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { createUrlEntry, ProvenanceEntry } from './ProvenanceEditorUtils'

export const ADD_PROVENANCE_URL_TITLE = 'Add Provenance URL'
export const URL_LABEL = 'URL'
export const URL_NAME_LABEL = 'Name (Optional)'
export const ADD_URL_BUTTON_TEXT = 'Add'
export const EMPTY_URL_ERROR = 'External URL must not be empty.'
export const MALFORMED_URL_ERROR =
  'External URL is malformed. Please enter a valid URL.'

export type AddProvenanceUrlDialogProps = {
  open: boolean
  onClose: () => void
  onAdd: (entry: ProvenanceEntry) => void
}

function getUrlError(url: string): string | undefined {
  if (url === '') {
    return EMPTY_URL_ERROR
  }
  if (!isValidWikiWidgetUrl(url)) {
    return MALFORMED_URL_ERROR
  }
  return undefined
}

function AddProvenanceUrlForm(
  props: Omit<AddProvenanceUrlDialogProps, 'open'>,
): ReactNode {
  const { onClose, onAdd } = props
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()

  function onConfirm() {
    const urlError = getUrlError(url)
    setError(urlError)
    if (!urlError) {
      onAdd(createUrlEntry(name, url))
    }
  }

  return (
    <ConfirmationDialog
      open
      title={ADD_PROVENANCE_URL_TITLE}
      maxWidth="sm"
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ children: ADD_URL_BUTTON_TEXT }}
      content={
        <Stack sx={{ gap: 2, pt: 1 }}>
          <TextField
            label={URL_LABEL}
            value={url}
            onChange={e => setUrl(e.target.value)}
            error={error !== undefined}
            helperText={error}
            autoFocus
            fullWidth
          />
          <TextField
            label={URL_NAME_LABEL}
            value={name}
            onChange={e => setName(e.target.value)}
            fullWidth
          />
        </Stack>
      }
    />
  )
}

/** Asks for an external URL, and optionally its name, to list as provenance. */
export default function AddProvenanceUrlDialog(
  props: AddProvenanceUrlDialogProps,
): ReactNode {
  const { open, ...formProps } = props
  // Mounting the form on open starts each addition with empty fields.
  return open ? <AddProvenanceUrlForm {...formProps} /> : null
}
