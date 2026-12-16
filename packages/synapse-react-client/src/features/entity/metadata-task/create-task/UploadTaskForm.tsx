import EntityIdTextField from '@/components/EntityFinder/EntityIdTextField'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import FieldDescription from '@/components/FieldDescription'
import JsonSchemaIdTextField from '@/components/JsonSchema/JsonSchemaPicker/JsonSchemaIdTextField'
import { TextField } from '@/components/TextField'
import { UserBadge } from '@/components/UserCard/UserBadge'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import {
  Alert,
  Box,
  Checkbox,
  FormControlLabel,
  InputLabel,
  Stack,
  Typography,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import noop from 'lodash-es/noop'
import {
  CURATE_TASK_DISABLED_STATUS_STATES,
  GENERIC_SAVE_ERROR_MESSAGE,
  NEXT_TASK_ASSIGNEE_DESCRIPTION,
  NEXT_TASK_ASSIGNEE_LABEL,
  NEXT_TASK_DATA_TYPE_DESCRIPTION,
  NEXT_TASK_DATA_TYPE_INVALID_MESSAGE,
  NEXT_TASK_DATA_TYPE_LABEL,
  NEXT_TASK_EXECUTOR_ID_DESCRIPTION,
  NEXT_TASK_EXECUTOR_ID_LABEL,
  NEXT_TASK_TOGGLE_LABEL,
  RUN_AS_CONSENT_UNAVAILABLE_LABEL,
  RUN_AS_DESCRIPTION,
  RUN_AS_LABEL,
  RUN_AS_REPLACED_WARNING,
  TASK_ID_FIELD_INVALID_ERROR_MESSAGE,
  UPLOAD_DATA_FOLDER_DESCRIPTION,
  UPLOAD_DATA_FOLDER_LABEL,
  UPLOAD_DATA_STORAGE_LOCATION_ID_DESCRIPTION,
  UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL,
  UPLOAD_ERROR_CONTACT_DESCRIPTION,
  UPLOAD_ERROR_CONTACT_LABEL,
  UPLOAD_EXECUTOR_ID_DESCRIPTION,
  UPLOAD_EXECUTOR_ID_LABEL,
  UPLOAD_HEARTBEAT_SECONDS_DESCRIPTION,
  UPLOAD_HEARTBEAT_SECONDS_INVALID_MESSAGE,
  UPLOAD_HEARTBEAT_SECONDS_LABEL,
  UPLOAD_REPORT_FOLDER_DESCRIPTION,
  UPLOAD_REPORT_FOLDER_LABEL,
  UPLOAD_REPORT_SCHEMA_DESCRIPTION,
  UPLOAD_REPORT_SCHEMA_LABEL,
  UPLOAD_SIDECAR_SCHEMA_DESCRIPTION,
  UPLOAD_SIDECAR_SCHEMA_LABEL,
  UPLOAD_SOURCE_ID_DESCRIPTION,
  UPLOAD_SOURCE_ID_LABEL,
  UPLOAD_SUBMISSIONS_FOLDER_DESCRIPTION,
  UPLOAD_SUBMISSIONS_FOLDER_LABEL,
} from '../utils/constants'
import CommonTaskFields from './CommonTaskFields'
import { ComputeTaskFormProps } from './ComputeTaskForm'
import ProjectSelectorField from './ProjectSelectorField'
import TaskExecutorField from './TaskExecutorField'
import TaskFormActions from './TaskFormActions'
import TaskFormHeader from './TaskFormHeader'
import TaskStatusField from './TaskStatusField'
import { useCurationTaskFormState } from './useCurationTaskFormState'
import { useUploadTypeFields } from './useUploadTypeFields'
import {
  buildUploadTaskPayload,
  isDataStorageLocationIdValid,
  isHeartbeatSecondsValid,
  isNextTaskDataTypeValid,
  UploadFolderField,
} from './utils/buildUploadTaskPayload'

export type UploadTaskFormProps = ComputeTaskFormProps

const NEXT_TASK_ASSIGNEE_INPUT_ID = 'upload-task-next-task-assignee'
const ERROR_CONTACT_INPUT_ID = 'upload-task-error-contact'

const FOLDER_FIELDS: {
  field: UploadFolderField
  label: string
  description: string
}[] = [
  {
    field: 'dataFolderId',
    label: UPLOAD_DATA_FOLDER_LABEL,
    description: UPLOAD_DATA_FOLDER_DESCRIPTION,
  },
  {
    field: 'submissionsFolderId',
    label: UPLOAD_SUBMISSIONS_FOLDER_LABEL,
    description: UPLOAD_SUBMISSIONS_FOLDER_DESCRIPTION,
  },
  {
    field: 'reportFolderId',
    label: UPLOAD_REPORT_FOLDER_LABEL,
    description: UPLOAD_REPORT_FOLDER_DESCRIPTION,
  },
]

/**
 * The create/edit form for an Upload Task (`UploadTaskProperties`): where a contributor's batches
 * are stored and reported, the sidecar schema a submission must satisfy, the executor that
 * processes each batch, and an optional next task to chain to. The executors act as the current
 * user, who must consent to that on every save.
 */
export default function UploadTaskForm(props: UploadTaskFormProps) {
  const {
    projectId,
    task,
    onCreated,
    onSaved,
    onDeleted,
    onBack,
    onCancel,
    onExit,
    pageTitle,
    pageDescription,
  } = props

  const form = useCurationTaskFormState({ projectId, task, onDeleted })
  const { isEditMode } = form
  const upload = useUploadTypeFields(task?.taskProperties)
  const { fields, updateFields } = upload
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const runAsPrincipalId = currentUserProfile?.ownerId

  // A task with no assignee cannot be submitted to.
  const isValid =
    form.isCommonFieldsValid &&
    form.isProjectValid &&
    !!form.assigneePrincipalId &&
    upload.isValid &&
    runAsPrincipalId != null

  async function handleSubmit() {
    const payload = buildUploadTaskPayload({
      existingTask: isEditMode ? task : undefined,
      projectId: form.effectiveProjectId,
      dataType: form.dataType,
      instructions: form.instructions,
      assigneePrincipalId: form.assigneePrincipalId,
      uploadTypeFields: fields,
      runAsPrincipalId: runAsPrincipalId!,
    })
    const result = await form.submitTaskAndStatus(payload)
    if (isEditMode) {
      onSaved?.(result)
    } else {
      onCreated?.(result)
    }
  }

  return (
    <Stack sx={{ gap: 3 }}>
      <TaskFormHeader
        onExit={onExit}
        pageTitle={pageTitle}
        pageDescription={pageDescription}
      />

      <Stack sx={{ gap: 3, width: '100%', maxWidth: 700, mx: 'auto' }}>
        {form.showProjectSelector && (
          <ProjectSelectorField
            value={form.selectedProjectId}
            onChange={form.setSelectedProjectId}
          />
        )}

        <CommonTaskFields
          dataType={form.dataType}
          onDataTypeChange={form.setDataType}
          dueDate={form.displayedDueDate}
          onDueDateChange={form.setPendingDueDate}
          instructions={form.instructions}
          onInstructionsChange={form.setInstructions}
          assigneePrincipalId={form.assigneePrincipalId}
          onAssigneePrincipalIdChange={form.setAssigneePrincipalId}
          isAssigneeRequired
        />

        {isEditMode && (
          <TaskStatusField
            labelId="upload-task-status-label"
            value={form.displayedStatusState}
            onChange={form.setPendingStatusState}
            disabled={form.isStatusFetching || form.currentTaskStatus == null}
            disabledStates={CURATE_TASK_DISABLED_STATUS_STATES}
          />
        )}

        <Stack sx={{ gap: 2 }}>
          <TextField
            label={UPLOAD_SOURCE_ID_LABEL}
            description={UPLOAD_SOURCE_ID_DESCRIPTION}
            fullWidth
            required
            value={fields.sourceId}
            onChange={e => updateFields({ sourceId: e.target.value })}
          />
          <TextField
            label={UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL}
            description={UPLOAD_DATA_STORAGE_LOCATION_ID_DESCRIPTION}
            fullWidth
            required
            value={fields.dataStorageLocationId}
            onChange={e =>
              updateFields({ dataStorageLocationId: e.target.value })
            }
            error={!isDataStorageLocationIdValid(fields.dataStorageLocationId)}
            helperText={
              isDataStorageLocationIdValid(fields.dataStorageLocationId)
                ? undefined
                : TASK_ID_FIELD_INVALID_ERROR_MESSAGE
            }
          />
          {FOLDER_FIELDS.map(({ field, label, description }) => (
            <EntityIdTextField
              key={field}
              label={label}
              description={description}
              value={fields[field]}
              onChange={value => updateFields({ [field]: value })}
              required
              entityFinderModalProps={{
                title: `Select ${label}`,
                promptCopy: description,
                confirmButtonCopy: 'Select',
                configuration: {
                  initialScope: FinderScope.ALL_PROJECTS,
                  initialContainer: 'root',
                  selectMultiple: false,
                  treeOnly: false,
                  versionSelection: VersionSelectionType.DISALLOWED,
                  selectableTypes: [EntityType.folder],
                },
              }}
            />
          ))}
          <JsonSchemaIdTextField
            label={UPLOAD_SIDECAR_SCHEMA_LABEL}
            description={UPLOAD_SIDECAR_SCHEMA_DESCRIPTION}
            required
            value={fields.sidecarSchemaId}
            onChange={sidecarSchemaId => updateFields({ sidecarSchemaId })}
          />
          <JsonSchemaIdTextField
            label={UPLOAD_REPORT_SCHEMA_LABEL}
            description={UPLOAD_REPORT_SCHEMA_DESCRIPTION}
            value={fields.reportSchemaId}
            onChange={reportSchemaId => updateFields({ reportSchemaId })}
          />
          <TaskExecutorField
            label={UPLOAD_EXECUTOR_ID_LABEL}
            description={UPLOAD_EXECUTOR_ID_DESCRIPTION}
            input={upload.executorInput}
          />
          <TextField
            label={UPLOAD_HEARTBEAT_SECONDS_LABEL}
            description={UPLOAD_HEARTBEAT_SECONDS_DESCRIPTION}
            fullWidth
            value={fields.heartbeatSeconds}
            onChange={e => updateFields({ heartbeatSeconds: e.target.value })}
            error={!isHeartbeatSecondsValid(fields.heartbeatSeconds)}
            helperText={
              isHeartbeatSecondsValid(fields.heartbeatSeconds)
                ? undefined
                : UPLOAD_HEARTBEAT_SECONDS_INVALID_MESSAGE
            }
          />
          <Box>
            <InputLabel htmlFor={ERROR_CONTACT_INPUT_ID}>
              {UPLOAD_ERROR_CONTACT_LABEL}
            </InputLabel>
            <FieldDescription>
              {UPLOAD_ERROR_CONTACT_DESCRIPTION}
            </FieldDescription>
            <UserSearchBox
              inputId={ERROR_CONTACT_INPUT_ID}
              value={fields.onErrorNotifyPrincipalId ?? null}
              onChange={id =>
                updateFields({ onErrorNotifyPrincipalId: id ?? undefined })
              }
              typeFilter={TYPE_FILTER.ALL}
            />
          </Box>
        </Stack>

        <Stack sx={{ gap: 2 }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={fields.hasNextTask}
                onChange={e => updateFields({ hasNextTask: e.target.checked })}
              />
            }
            label={NEXT_TASK_TOGGLE_LABEL}
          />
          {fields.hasNextTask && (
            <>
              <TextField
                label={NEXT_TASK_DATA_TYPE_LABEL}
                description={NEXT_TASK_DATA_TYPE_DESCRIPTION}
                fullWidth
                required
                value={fields.nextTaskDataType}
                onChange={e =>
                  updateFields({ nextTaskDataType: e.target.value })
                }
                error={!isNextTaskDataTypeValid(fields.nextTaskDataType)}
                helperText={
                  isNextTaskDataTypeValid(fields.nextTaskDataType)
                    ? undefined
                    : NEXT_TASK_DATA_TYPE_INVALID_MESSAGE
                }
              />
              <TaskExecutorField
                label={NEXT_TASK_EXECUTOR_ID_LABEL}
                description={NEXT_TASK_EXECUTOR_ID_DESCRIPTION}
                input={upload.nextTaskExecutorInput}
              />
              <Box>
                <InputLabel htmlFor={NEXT_TASK_ASSIGNEE_INPUT_ID}>
                  {NEXT_TASK_ASSIGNEE_LABEL}
                </InputLabel>
                <FieldDescription>
                  {NEXT_TASK_ASSIGNEE_DESCRIPTION}
                </FieldDescription>
                <UserSearchBox
                  inputId={NEXT_TASK_ASSIGNEE_INPUT_ID}
                  value={fields.nextTaskAssigneePrincipalId ?? null}
                  onChange={id =>
                    updateFields({
                      nextTaskAssigneePrincipalId: id ?? undefined,
                    })
                  }
                  typeFilter={TYPE_FILTER.ALL}
                />
              </Box>
            </>
          )}
        </Stack>

        <Stack sx={{ gap: 1 }}>
          <Typography variant="label" component="p">
            {RUN_AS_LABEL}
          </Typography>
          <FieldDescription>{RUN_AS_DESCRIPTION}</FieldDescription>
          <UserBadge userId={runAsPrincipalId} disableLink />
          {upload.initialRunAsPrincipalId != null &&
            runAsPrincipalId != null &&
            upload.initialRunAsPrincipalId.toString() !== runAsPrincipalId && (
              <Alert severity="warning">{RUN_AS_REPLACED_WARNING}</Alert>
            )}
          <FormControlLabel
            control={
              <Checkbox
                required
                checked={upload.hasConsented}
                disabled={upload.consentLabel == null}
                onChange={e => upload.setHasConsented(e.target.checked)}
              />
            }
            label={upload.consentLabel ?? RUN_AS_CONSENT_UNAVAILABLE_LABEL}
          />
        </Stack>

        {form.error && (
          <Alert severity="error">
            {form.error.reason ?? GENERIC_SAVE_ERROR_MESSAGE}
          </Alert>
        )}
      </Stack>

      <TaskFormActions
        isEditMode={isEditMode}
        isPending={form.isPending}
        isValid={isValid}
        onSubmit={() => void handleSubmit().catch(noop)}
        onBack={onBack}
        onCancel={onCancel}
        canDelete={form.canDelete}
        showDeleteConfirmation={form.showDeleteConfirmation}
        onRequestDelete={() => form.setShowDeleteConfirmation(true)}
        onConfirmDelete={() => {
          if (task?.taskId != null) form.deleteTask(task.taskId)
        }}
        onCancelDelete={() => form.setShowDeleteConfirmation(false)}
        isDeletePending={form.isDeletePending}
      />
    </Stack>
  )
}
