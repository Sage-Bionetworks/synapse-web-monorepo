import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateEntity } from '@/synapse-queries/entity/useEntity'
import { Stack, TextField } from '@mui/material'
import {
  DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  DockerRepository,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { blankAsUndefined } from './blankAsUndefined'
import { SAVE_BUTTON_TEXT } from './dialogText'

export const ADD_EXTERNAL_REPO_TITLE = 'Add External Repository'
export const REPOSITORY_NAME_LABEL = 'Repository Name'
export const REPOSITORY_NAME_PLACEHOLDER = 'index.docker.io:5000/library/ubuntu'
export const REPOSITORY_NAME_REQUIRED_ERROR = 'Repository name is required'
export const EXTERNAL_REPO_ADDED_MESSAGE =
  'An external repository has been added'

export type AddExternalDockerRepoDialogProps = {
  open: boolean
  onClose: () => void
  /** The project that will contain the repository */
  projectId: string
  onEntityUpdated?: (entityId: string) => void
}

/** Registers an externally hosted Docker repository in a project. */
export default function AddExternalDockerRepoDialog(
  props: AddExternalDockerRepoDialogProps,
) {
  const { open, onClose, projectId, onEntityUpdated } = props
  const [repositoryName, setRepositoryName] = useState('')
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: createEntity,
    isPending,
    error,
  } = useCreateEntity({
    onSuccess: () => {
      onClose()
      displayToast(EXTERNAL_REPO_ADDED_MESSAGE, 'info')
      onEntityUpdated?.(projectId)
    },
  })

  const onConfirm = () => {
    const name = blankAsUndefined(repositoryName)
    if (!name) {
      setValidationError(REPOSITORY_NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    // The server sets isManaged; the name stays unset, so the server reports the entity's ID as its name
    createEntity({
      parentId: projectId,
      repositoryName: name,
      concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
    } as DockerRepository)
  }

  return (
    <ConfirmationDialog
      open={open}
      title={ADD_EXTERNAL_REPO_TITLE}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ children: SAVE_BUTTON_TEXT, loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={REPOSITORY_NAME_LABEL}
            placeholder={REPOSITORY_NAME_PLACEHOLDER}
            value={repositoryName}
            onChange={e => setRepositoryName(e.target.value)}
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
