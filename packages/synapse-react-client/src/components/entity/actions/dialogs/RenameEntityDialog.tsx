import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useUpdateEntity } from '@/synapse-queries/entity/useEntity'
import {
  convertToEntityType,
  entityTypeToFriendlyName,
  isTable,
} from '@/utils/functions/EntityTypeUtils'
import { Stack, TextField } from '@mui/material'
import { Entity } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { RENAME_PREFIX } from '../entityActionStates'
import { blankAsUndefined } from './blankAsUndefined'
import { NAME_LABEL, NAME_REQUIRED_ERROR } from './dialogText'

export const DESCRIPTION_LABEL = 'Description'

export type RenameEntityDialogProps = {
  open: boolean
  onClose: () => void
  entity: Entity
  onEntityUpdated?: (entityId: string) => void
}

/** Changes an entity's name and, for tables and views, its description. */
export default function RenameEntityDialog(props: RenameEntityDialogProps) {
  const { open, onClose, entity, onEntityUpdated } = props
  const showDescription = isTable(entity)
  const [name, setName] = useState(entity.name)
  const [description, setDescription] = useState(entity.description ?? '')
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: updateEntity,
    isPending,
    error,
  } = useUpdateEntity({
    onSuccess: updated => {
      onEntityUpdated?.(updated.id!)
      onClose()
    },
  })

  const onConfirm = () => {
    const newName = blankAsUndefined(name)
    // Only tables show a description; other entities keep theirs
    const newDescription = showDescription
      ? blankAsUndefined(description)
      : entity.description
    if (!newName) {
      setValidationError(NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    if (newName === entity.name && newDescription === entity.description) {
      onClose()
      return
    }
    updateEntity({ ...entity, name: newName, description: newDescription })
  }

  const typeName = entityTypeToFriendlyName(
    convertToEntityType(entity.concreteType),
  )

  return (
    <ConfirmationDialog
      open={open}
      title={RENAME_PREFIX + typeName}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={NAME_LABEL}
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
            fullWidth
          />
          {showDescription && (
            <TextField
              label={DESCRIPTION_LABEL}
              value={description}
              onChange={e => setDescription(e.target.value)}
              multiline
              minRows={3}
              fullWidth
            />
          )}
          {(validationError ?? error) && (
            <ErrorBanner error={validationError ?? error} />
          )}
        </Stack>
      }
    />
  )
}
