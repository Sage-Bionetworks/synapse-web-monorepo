import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { Alert, TextField } from '@mui/material'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'

export const ENTER_PAGE_TITLE = 'Enter Page Title'
export const ERROR_PAGE_CREATION_FAILED =
  'Page creation failed. Please try again'

export type AddWikiSubpageDialogProps = {
  isCreating: boolean
  error: SynapseClientError | null
  onCreate: (title: string) => void
  onCancel: () => void
}

/** Asks for the title of a new wiki subpage. */
export default function AddWikiSubpageDialog(props: AddWikiSubpageDialogProps) {
  const { isCreating, error, onCreate, onCancel } = props
  const [title, setTitle] = useState('')
  const trimmedTitle = title.trim()
  const canCreate = trimmedTitle !== '' && !isCreating

  const submit = () => {
    if (canCreate) {
      onCreate(trimmedTitle)
    }
  }

  return (
    <ConfirmationDialog
      open
      title={ENTER_PAGE_TITLE}
      fullWidth
      content={
        <form
          onSubmit={e => {
            e.preventDefault()
            submit()
          }}
        >
          <TextField
            autoFocus
            fullWidth
            value={title}
            onChange={e => setTitle(e.target.value)}
            slotProps={{ htmlInput: { 'aria-label': ENTER_PAGE_TITLE } }}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {`${ERROR_PAGE_CREATION_FAILED}: ${error.reason}`}
            </Alert>
          )}
        </form>
      }
      onCancel={onCancel}
      cancelButtonProps={{ disabled: isCreating }}
      confirmButtonProps={{
        children: isCreating ? 'Saving...' : 'OK',
        disabled: !canCreate,
      }}
      onConfirm={submit}
    />
  )
}
