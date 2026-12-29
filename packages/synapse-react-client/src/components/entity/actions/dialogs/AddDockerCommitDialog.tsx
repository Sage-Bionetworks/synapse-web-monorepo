import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import { useAddDockerCommit } from '@/synapse-queries/docker/useAddDockerCommit'
import { InputAdornment, Stack, TextField } from '@mui/material'
import { useState } from 'react'
import { blankAsUndefined } from './blankAsUndefined'

export const ADD_DOCKER_COMMIT_TITLE =
  'Add a Commit to External Docker Repository'
export const DIGEST_LABEL = 'Docker Image Digest'
export const DIGEST_HELP = 'The SHA256 digest of the Docker image (required)'
export const DIGEST_PLACEHOLDER = 'sha256:abc123def456...'
export const TAG_LABEL = 'Tag (Optional)'
export const TAG_HELP = 'An optional tag to identify this commit'
export const TAG_PLACEHOLDER = 'e.g., v1.0.0'
export const ADD_COMMIT_BUTTON_TEXT = 'Add Commit'
export const DIGEST_REQUIRED_ERROR = 'Digest is required'

export type AddDockerCommitDialogProps = {
  open: boolean
  onClose: () => void
  /** The external Docker repository */
  entityId: string
  onEntityUpdated?: (entityId: string) => void
}

/** Records a commit (image digest and optional tag) on an external Docker repository. */
export default function AddDockerCommitDialog(
  props: AddDockerCommitDialogProps,
) {
  const { open, onClose, entityId, onEntityUpdated } = props
  const [digest, setDigest] = useState('')
  const [tag, setTag] = useState('')
  const [validationError, setValidationError] = useState<string>()

  const {
    mutate: addCommit,
    isPending,
    error,
  } = useAddDockerCommit({
    onSuccess: () => {
      onClose()
      onEntityUpdated?.(entityId)
    },
  })

  const onConfirm = () => {
    const newDigest = blankAsUndefined(digest)
    if (!newDigest) {
      setValidationError(DIGEST_REQUIRED_ERROR)
      return
    }
    setValidationError(undefined)
    addCommit({
      entityId,
      dockerCommit: { digest: newDigest, tag: blankAsUndefined(tag) },
    })
  }

  return (
    <ConfirmationDialog
      open={open}
      title={ADD_DOCKER_COMMIT_TITLE}
      fullWidth
      onCancel={onClose}
      onConfirm={onConfirm}
      confirmButtonProps={{
        children: ADD_COMMIT_BUTTON_TEXT,
        loading: isPending,
      }}
      content={
        <Stack spacing={2}>
          <TextField
            label={DIGEST_LABEL}
            placeholder={DIGEST_PLACEHOLDER}
            value={digest}
            onChange={e => setDigest(e.target.value)}
            required
            autoFocus
            fullWidth
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <HelpPopover markdownText={DIGEST_HELP} />
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField
            label={TAG_LABEL}
            placeholder={TAG_PLACEHOLDER}
            value={tag}
            onChange={e => setTag(e.target.value)}
            fullWidth
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <HelpPopover markdownText={TAG_HELP} />
                  </InputAdornment>
                ),
              },
            }}
          />
          {(validationError ?? error) && (
            <ErrorBanner error={validationError ?? error} />
          )}
        </Stack>
      }
    />
  )
}
