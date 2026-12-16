import { BasicFileHandleUpload } from '@/components/file/upload/BasicFileHandleUpload'
import { FileSelectionError } from '@/components/file/upload/validateFileSelection'
import { useGetCurationTask } from '@/synapse-queries/curation/task/useCurationTask'
import { useSubmitToCurationTask } from '@/synapse-queries/curation/task/useTaskRun'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import TaskFormHeader from '../create-task/TaskFormHeader'
import {
  MAX_SIDECAR_BYTES,
  SIDECAR_CONTENT_TYPES,
  SUBMIT_BATCH_LABEL,
  SUBMIT_BATCH_PAGE_DESCRIPTION,
  UPLOAD_ATTESTATION,
  VIEW_RUNS_LABEL,
} from '../utils/constants'
import { getTaskRunPath, getTaskRunsPath } from './taskRunPaths'

export type UploadTaskSubmitPageProps = {
  taskId: number
  /** Shows a "Back to All Tasks" button that calls this. */
  onExit?: () => void
}

/**
 * Where a contributor submits a batch to an Upload Task: they upload its sidecar, attest that it
 * holds no Safe Harbor identifiers, and submit. A submission the server accepts opens the new run.
 */
export function UploadTaskSubmitPage(props: UploadTaskSubmitPageProps) {
  const { taskId, onExit } = props
  const navigate = useNavigate()
  const { data: task } = useGetCurationTask(taskId)
  const [sidecar, setSidecar] = useState<{
    fileHandleId: string
    fileName: string
  }>()
  const [selectionError, setSelectionError] = useState<FileSelectionError>()
  // A sidecar that is still uploading replaces the one shown, so it can't be submitted yet.
  const [isUploading, setIsUploading] = useState(false)
  const [hasAttested, setHasAttested] = useState(false)

  const { mutate: submit, isPending, error } = useSubmitToCurationTask()

  return (
    <Stack sx={{ gap: 3 }}>
      <TaskFormHeader
        onExit={onExit}
        pageTitle={SUBMIT_BATCH_LABEL}
        pageDescription={task?.dataType}
      />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          onClick={() => void navigate(getTaskRunsPath(taskId))}
        >
          {VIEW_RUNS_LABEL}
        </Button>
      </Box>
      <Paper sx={{ p: 3, width: '100%', maxWidth: 700, mx: 'auto' }}>
        <Stack sx={{ gap: 3 }}>
          {task?.instructions && (
            <Typography variant="body1">{task.instructions}</Typography>
          )}
          <Typography variant="body1">
            {SUBMIT_BATCH_PAGE_DESCRIPTION}
          </Typography>
          <Stack sx={{ gap: 1 }}>
            <Typography variant="label" component="p">
              Sidecar
            </Typography>
            {sidecar && (
              <Typography variant="body1">{sidecar.fileName}</Typography>
            )}
            <BasicFileHandleUpload
              allowMultipleUpload={false}
              disableDragAndDrop={true}
              acceptedContentTypes={SIDECAR_CONTENT_TYPES}
              maxFileSizeBytes={MAX_SIDECAR_BYTES}
              onValidationError={error => setSelectionError(error ?? undefined)}
              onStateChange={state => setIsUploading(state === 'UPLOADING')}
              onFileUploadComplete={(fileHandleId, file) =>
                setSidecar({ fileHandleId, fileName: file.name })
              }
            />
            {selectionError && (
              <Alert severity="error">{selectionError.message}</Alert>
            )}
          </Stack>
          <FormControlLabel
            control={
              <Checkbox
                required
                checked={hasAttested}
                onChange={e => setHasAttested(e.target.checked)}
              />
            }
            label={UPLOAD_ATTESTATION.text}
          />
          {error && <Alert severity="error">{error.reason}</Alert>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              disabled={sidecar == null || isUploading || !hasAttested}
              loading={isPending}
              onClick={() =>
                submit(
                  {
                    taskId,
                    taskSubmissionRequest: {
                      sidecarFileHandleId: sidecar!.fileHandleId,
                      attestation: {
                        accepted: true,
                        textVersion: UPLOAD_ATTESTATION.textVersion,
                      },
                    },
                  },
                  // A validation can take minutes, so only a page still open opens the new run.
                  {
                    onSuccess: run =>
                      void navigate(getTaskRunPath(taskId, run.runId!)),
                  },
                )
              }
            >
              Submit
            </Button>
          </Box>
        </Stack>
      </Paper>
    </Stack>
  )
}

export default UploadTaskSubmitPage
