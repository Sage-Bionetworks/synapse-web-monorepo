import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateEntity } from '@/synapse-queries/entity/useEntity'
import { Stack, TextField } from '@mui/material'
import {
  Folder,
  FOLDER_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { blankAsUndefined } from './blankAsUndefined'
import { NAME_LABEL, NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'

export const NEW_FOLDER_TITLE = 'New Folder'
export const FOLDER_NAME_PLACEHOLDER = 'Enter a folder name...'
export const VIEW_FOLDER_BUTTON_TEXT = 'View Folder'
export const getFolderAddedMessage = (folderName: string) =>
  `Folder '${folderName}' Added`

export type CreateFolderDialogProps = {
  open: boolean
  onClose: () => void
  /** The project or folder that will contain the new folder */
  parentId: string
  onEntityUpdated?: (entityId: string) => void
}

/** Asks for a name and creates a folder in the parent; the success toast links to the new folder. */
export default function CreateFolderDialog(props: CreateFolderDialogProps) {
  const { open, onClose, parentId, onEntityUpdated } = props
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: createEntity,
    isPending,
    error,
  } = useCreateEntity({
    onSuccess: folder => {
      onClose()
      displayToast(getFolderAddedMessage(folder.name), 'info', {
        primaryButtonConfig: {
          text: VIEW_FOLDER_BUTTON_TEXT,
          onClick: () =>
            void navigate(getSynapsePlacePath({ entityId: folder.id! })),
        },
      })
      onEntityUpdated?.(parentId)
    },
  })

  const onConfirm = () => {
    const folderName = blankAsUndefined(name)
    if (!folderName) {
      setValidationError(NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    const folder: Folder = {
      name: folderName,
      parentId,
      concreteType: FOLDER_CONCRETE_TYPE_VALUE,
    }
    createEntity(folder)
  }

  return (
    <ConfirmationDialog
      open={open}
      title={NEW_FOLDER_TITLE}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ children: SAVE_BUTTON_TEXT, loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={NAME_LABEL}
            placeholder={FOLDER_NAME_PLACEHOLDER}
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
            fullWidth
          />
          {(validationError ?? error) && (
            <ErrorBanner error={validationError ?? error} />
          )}
        </Stack>
      }
    />
  )
}
