import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import { useSynapseMultipartUpload } from '@/synapse-queries/file/useSynapseMultipartUpload'
import { fixDefaultContentType } from '@/utils/ContentTypeUtils'
import CheckCircle from '@mui/icons-material/CheckCircle'
import Upload from '@mui/icons-material/Upload'
import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { FileHandle } from '@sage-bionetworks/synapse-types'
import { ChangeEvent, useEffect, useRef, useState } from 'react'
import {
  INVALID_ATTACHMENT_FILE_NAME_MESSAGE,
  VALID_ATTACHMENT_FILE_NAME_PATTERN,
} from './wikiAttachmentFileValidation'

export const DEFAULT_UPLOAD_BUTTON_TEXT = 'Browse...'

export type WikiAttachmentUploadProps = {
  /** Called with the file handle created for the uploaded file, which the page must still be saved with */
  onUploaded: (fileHandle: Pick<FileHandle, 'id' | 'fileName'>) => void
  buttonText?: string
  /** The file types the file picker offers, as in the `accept` attribute of a file input */
  accept?: string
  /** Rejects a file before it is uploaded by returning the error message to show */
  validateFile?: (file: File) => string | undefined
}

/**
 * Uploads one local file to Synapse storage as a new wiki attachment. Once the upload succeeds, the picker is replaced
 * by a confirmation; give the component a new `key` to upload another file.
 */
export function WikiAttachmentUpload({
  onUploaded,
  buttonText = DEFAULT_UPLOAD_BUTTON_TEXT,
  accept,
  validateFile,
}: WikiAttachmentUploadProps) {
  const [validationError, setValidationError] = useState<string>()
  const [progressPercent, setProgressPercent] = useState(0)
  const abortControllerRef = useRef<AbortController>(null)
  const {
    mutate: upload,
    data: uploaded,
    isPending: isUploading,
    error: uploadError,
    reset: resetUpload,
  } = useSynapseMultipartUpload()

  // An upload still running when the dialog closes would only create an orphaned file handle
  useEffect(() => () => abortControllerRef.current?.abort(), [])

  function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Clearing the input lets the user pick the same file again after fixing what made it fail
    event.target.value = ''
    if (!file) {
      return
    }
    resetUpload()
    const invalidMessage = VALID_ATTACHMENT_FILE_NAME_PATTERN.test(file.name)
      ? validateFile?.(file)
      : INVALID_ATTACHMENT_FILE_NAME_MESSAGE
    setValidationError(invalidMessage)
    if (invalidMessage) {
      return
    }
    // Hashing the file comes before any progress is reported, so start just above zero to show the upload began
    setProgressPercent(1)
    const abortController = new AbortController()
    abortControllerRef.current = abortController
    upload(
      {
        blob: file,
        fileName: file.name,
        contentType: fixDefaultContentType(file.type, file.name),
        storageLocationId: SYNAPSE_STORAGE_LOCATION_ID,
        abortController,
        progressCallback: ({ value, total }) =>
          setProgressPercent(Math.max(1, Math.round((value * 100) / total))),
      },
      {
        onSuccess: ({ fileHandleId, fileName }) =>
          onUploaded({ id: fileHandleId, fileName }),
      },
    )
  }

  if (uploaded) {
    return (
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <CheckCircle color="success" fontSize="small" />
        <Typography>
          Uploaded &apos;{uploaded.fileName}&apos; successfully
        </Typography>
      </Stack>
    )
  }

  return (
    <Stack sx={{ gap: 2 }}>
      <Box>
        <Button
          component="label"
          variant="outlined"
          startIcon={<Upload />}
          disabled={isUploading}
        >
          {buttonText}
          <input
            type="file"
            hidden
            accept={accept}
            disabled={isUploading}
            onChange={onFileSelected}
          />
        </Button>
      </Box>
      {isUploading && (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <LinearProgress
            variant="determinate"
            value={progressPercent}
            aria-label="Upload progress"
            sx={{ flexGrow: 1 }}
          />
          <Typography variant="body2">{progressPercent}%</Typography>
        </Stack>
      )}
      <ErrorBanner error={validationError ?? uploadError} />
    </Stack>
  )
}
