import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import { useSynapseMultipartUpload } from '@/synapse-queries/file/useSynapseMultipartUpload'
import { fixDefaultContentType } from '@/utils/ContentTypeUtils'
import Upload from '@mui/icons-material/Upload'
import {
  Box,
  Button,
  Collapse,
  IconButton,
  InputAdornment,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { ChangeEvent, useEffect, useRef, useState } from 'react'

export const FILE_ID_PLACEHOLDER = 'File ID'
export const UPLOAD_FILE_BUTTON_LABEL = 'Upload a file'
export const SELECT_FILE_TEXT = 'Select a file to upload.'
export const BROWSE_BUTTON_TEXT = 'Browse...'

export type TableFileHandleCellEditorProps = {
  /** The accessible name of the cell */
  label: string
  value: string | null
  onChange: (value: string | null) => void
  error?: string
}

/** Edits a FILEHANDLEID cell: a file handle's id, typed or made by uploading a file to Synapse storage */
export default function TableFileHandleCellEditor({
  label,
  value,
  onChange,
  error,
}: TableFileHandleCellEditorProps) {
  const [isUploadShown, setIsUploadShown] = useState(false)
  const abortControllerRef = useRef<AbortController>(null)
  const {
    mutate: upload,
    isPending: isUploading,
    error: uploadError,
    reset: resetUpload,
  } = useSynapseMultipartUpload()

  // An upload still running when the editor closes would only create an orphaned file handle
  useEffect(() => () => abortControllerRef.current?.abort(), [])

  function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Clearing the input lets the user pick the same file again after a failed upload
    event.target.value = ''
    if (!file) {
      return
    }
    const abortController = new AbortController()
    abortControllerRef.current = abortController
    upload(
      {
        blob: file,
        fileName: file.name,
        contentType: fixDefaultContentType(file.type, file.name),
        storageLocationId: SYNAPSE_STORAGE_LOCATION_ID,
        abortController,
      },
      {
        onSuccess: ({ fileHandleId }) => {
          onChange(fileHandleId)
          setIsUploadShown(false)
        },
      },
    )
  }

  return (
    <Box>
      <TextField
        size="small"
        fullWidth
        placeholder={FILE_ID_PLACEHOLDER}
        value={value ?? ''}
        onChange={e => onChange(e.target.value || null)}
        error={Boolean(error)}
        helperText={error}
        slotProps={{
          htmlInput: { 'aria-label': label },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={UPLOAD_FILE_BUTTON_LABEL}
                  edge="end"
                  onClick={() => {
                    resetUpload()
                    setIsUploadShown(shown => !shown)
                  }}
                >
                  <Upload />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Collapse in={isUploadShown} unmountOnExit>
        <Stack sx={{ gap: 1, mt: 1 }}>
          <Typography variant="body2">{SELECT_FILE_TEXT}</Typography>
          <Box>
            <Button
              component="label"
              variant="outlined"
              size="small"
              disabled={isUploading}
            >
              {BROWSE_BUTTON_TEXT}
              <input
                type="file"
                hidden
                disabled={isUploading}
                onChange={onFileSelected}
              />
            </Button>
          </Box>
          {isUploading && <LinearProgress aria-label="Upload progress" />}
          <ErrorBanner error={uploadError} />
        </Stack>
      </Collapse>
    </Box>
  )
}
