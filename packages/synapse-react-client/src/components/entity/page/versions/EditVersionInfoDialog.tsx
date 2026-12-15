import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { blankAsUndefined } from '@/components/entity/actions/dialogs/blankAsUndefined'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useUpdateCurrentEntity } from '@/synapse-queries/entity/useEntity'
import { Stack, TextField } from '@mui/material'
import { VersionableEntity } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const EDIT_VERSION_INFO_TITLE = 'Edit Version Info'
export const VERSION_LABEL_LABEL = 'Version label'
export const VERSION_COMMENT_LABEL = 'Version comment'
export const getVersionInfoUpdatedMessage = (entityName: string) =>
  `Updated Version Info: ${entityName}`

export type EditVersionInfoDialogProps = {
  onClose: () => void
  /** The current version of the entity, whose label and comment the dialog edits */
  entity: VersionableEntity
}

/** Edits the label and comment of the current version of an entity. Mount it to open it. */
export default function EditVersionInfoDialog(
  props: EditVersionInfoDialogProps,
) {
  const { onClose, entity } = props
  const [label, setLabel] = useState(entity.versionLabel ?? '')
  const [comment, setComment] = useState(entity.versionComment ?? '')

  const {
    mutate: updateEntity,
    isPending,
    error,
  } = useUpdateCurrentEntity<VersionableEntity>({
    onSuccess: ({ updatedEntity }) => {
      displayToast(getVersionInfoUpdatedMessage(updatedEntity.name), 'info')
      onClose()
    },
  })

  const onConfirm = () => {
    const versionLabel = blankAsUndefined(label)
    const versionComment = blankAsUndefined(comment)
    if (
      versionLabel === entity.versionLabel &&
      versionComment === entity.versionComment
    ) {
      onClose()
      return
    }
    updateEntity({
      entityId: entity.id!,
      change: current => ({ ...current, versionLabel, versionComment }),
    })
  }

  return (
    <ConfirmationDialog
      open
      title={EDIT_VERSION_INFO_TITLE}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={VERSION_LABEL_LABEL}
            value={label}
            onChange={e => setLabel(e.target.value)}
            autoFocus
            fullWidth
          />
          <TextField
            label={VERSION_COMMENT_LABEL}
            value={comment}
            onChange={e => setComment(e.target.value)}
            multiline
            minRows={2}
            fullWidth
          />
          {error && <ErrorBanner error={error} />}
        </Stack>
      }
    />
  )
}
