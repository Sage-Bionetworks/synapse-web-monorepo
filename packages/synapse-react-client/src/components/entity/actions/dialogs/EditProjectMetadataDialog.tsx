import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useUpdateEntity } from '@/synapse-queries/entity/useEntity'
import {
  Alert,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Project } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import { blankAsUndefined } from './blankAsUndefined'
import { NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'

export const EDIT_PROJECT_METADATA_TITLE = 'Edit Project Metadata'
export const PROJECT_NAME_LABEL = 'Synapse Project Name'
export const PROJECT_ALIAS_LABEL = 'Add a "Friendly" URL Name (Optional)'
export const PROJECT_ALIAS_DESCRIPTION =
  'You may add a personalized URL alias which will redirect users to this project automatically.'
export const PROJECT_ALIAS_URL_PREFIX = 'https://www.synapse.org/'
export const PROJECT_ALIAS_PLACEHOLDER = 'UberInterestingResearch'
export const PROJECT_ALIAS_CHANGE_WARNING =
  'Changing the friendly URL name will release the previous name for anyone to use.'

export type EditProjectMetadataDialogProps = {
  open: boolean
  onClose: () => void
  project: Project
  /** The user's CHANGE_SETTINGS permission on the project; only they may change its alias */
  canChangeSettings: boolean
  onEntityUpdated?: (entityId: string) => void
}

/** Changes a project's name and, for users who may change its settings, its friendly URL alias. */
export default function EditProjectMetadataDialog(
  props: EditProjectMetadataDialogProps,
) {
  const { open, onClose, project, canChangeSettings, onEntityUpdated } = props
  const [name, setName] = useState(project.name)
  const [alias, setAlias] = useState(project.alias ?? '')
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: updateEntity,
    isPending,
    error,
  } = useUpdateEntity<Project>({
    onSuccess: updated => {
      onEntityUpdated?.(updated.id!)
      onClose()
    },
  })

  const onConfirm = () => {
    const newName = blankAsUndefined(name)
    const newAlias = blankAsUndefined(alias)
    if (!newName) {
      setValidationError(NAME_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    if (newName === project.name && newAlias === project.alias) {
      onClose()
      return
    }
    updateEntity({ ...project, name: newName, alias: newAlias })
  }

  return (
    <ConfirmationDialog
      open={open}
      title={EDIT_PROJECT_METADATA_TITLE}
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{ children: SAVE_BUTTON_TEXT, loading: isPending }}
      content={
        <Stack spacing={2}>
          <TextField
            label={PROJECT_NAME_LABEL}
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
            fullWidth
          />
          {canChangeSettings && (
            <>
              <Typography variant="body1">
                {PROJECT_ALIAS_DESCRIPTION}
              </Typography>
              <TextField
                label={PROJECT_ALIAS_LABEL}
                value={alias}
                onChange={e => setAlias(e.target.value)}
                placeholder={PROJECT_ALIAS_PLACEHOLDER}
                fullWidth
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        {PROJECT_ALIAS_URL_PREFIX}
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Alert severity="warning">
                <strong>Note</strong> {PROJECT_ALIAS_CHANGE_WARNING}
              </Alert>
            </>
          )}
          {(validationError ?? error) && (
            <ErrorBanner error={validationError ?? error} />
          )}
        </Stack>
      }
    />
  )
}
