import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useUpdateEntity } from '@/synapse-queries/entity/useEntity'
import { useUpdateFileEntityFileHandle } from '@/synapse-queries/file/useUpdateFileEntityFileHandle'
import { Stack, TextField } from '@mui/material'
import { FileEntity, FileHandle } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { blankAsUndefined } from './blankAsUndefined'
import { NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'

export const EDIT_FILE_METADATA_TITLE = 'Edit File Metadata'
export const ENTITY_NAME_LABEL = 'Synapse name'
export const FILE_NAME_LABEL = 'Download file as'
export const CONTENT_TYPE_LABEL = 'Content type'
export const FILE_NAME_REQUIRED_ERROR =
  'File name must include at least one character.'

export type EditFileMetadataDialogProps = {
  open: boolean
  onClose: () => void
  /** The current version of the file */
  fileEntity: FileEntity
  /** The file's data file handle (the bundle file handle whose ID is `fileEntity.dataFileHandleId`) */
  fileHandle: FileHandle
  onEntityUpdated?: (entityId: string) => void
}

/**
 * Changes a file's Synapse name, the name it downloads as, and its content type. A new file name or content type
 * copies the data file handle with the new values.
 */
export default function EditFileMetadataDialog(
  props: EditFileMetadataDialogProps,
) {
  const { open, onClose, fileEntity, fileHandle, onEntityUpdated } = props
  const [entityName, setEntityName] = useState(fileEntity.name)
  const [fileName, setFileName] = useState(fileHandle.fileName)
  const [contentType, setContentType] = useState(fileHandle.contentType ?? '')
  const [validationError, setValidationError] = useState<string>()

  const onSuccess = (updated: FileEntity) => {
    onEntityUpdated?.(updated.id!)
    onClose()
  }
  const updateEntity = useUpdateEntity<FileEntity>({ onSuccess })
  const updateFileHandle = useUpdateFileEntityFileHandle({ onSuccess })
  const isPending = updateEntity.isPending || updateFileHandle.isPending
  const error = updateEntity.error ?? updateFileHandle.error

  const onConfirm = () => {
    const newEntityName = blankAsUndefined(entityName)
    const newFileName = blankAsUndefined(fileName)
    const newContentType = blankAsUndefined(contentType)
    if (!newEntityName) {
      setValidationError(NAME_REQUIRED_ERROR)
      return
    }
    if (!newFileName) {
      setValidationError(FILE_NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    const updatedFileEntity = { ...fileEntity, name: newEntityName }
    if (
      newFileName !== fileHandle.fileName ||
      newContentType !== (fileHandle.contentType ?? undefined)
    ) {
      updateFileHandle.mutate({
        fileEntity: updatedFileEntity,
        newFileName,
        newContentType,
      })
    } else if (newEntityName !== fileEntity.name) {
      updateEntity.mutate(updatedFileEntity)
    } else {
      onClose()
    }
  }

  return (
    <ConfirmationDialog
      open={open}
      title={EDIT_FILE_METADATA_TITLE}
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ children: SAVE_BUTTON_TEXT, loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={ENTITY_NAME_LABEL}
            value={entityName}
            onChange={e => setEntityName(e.target.value)}
            autoFocus
            fullWidth
          />
          <TextField
            label={FILE_NAME_LABEL}
            value={fileName}
            onChange={e => setFileName(e.target.value)}
            fullWidth
          />
          <TextField
            label={CONTENT_TYPE_LABEL}
            value={contentType}
            onChange={e => setContentType(e.target.value)}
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
