import {
  CurationTask,
  UploadTaskProperties,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { isWholeNumberWithin } from '@/utils/functions/wholeNumber'
import {
  BATCH_ID_VARIABLE,
  HEARTBEAT_SECONDS_BOUNDS,
} from '../../utils/constants'
import { isValidTaskIdInput, parseTaskIdInput } from './taskIdValidation'

/** The Upload Task-specific fields of the create/edit task form, as entered. */
export type UploadTypeFields = {
  sourceId: string
  dataStorageLocationId: string
  dataFolderId: string
  submissionsFolderId: string
  reportFolderId: string
  sidecarSchemaId: string
  reportSchemaId: string
  executorId: string
  heartbeatSeconds: string
  onErrorNotifyPrincipalId: string | undefined
  hasNextTask: boolean
  nextTaskDataType: string
  nextTaskExecutorId: string
  nextTaskAssigneePrincipalId: string | undefined
}

export type UploadFolderField =
  | 'dataFolderId'
  | 'submissionsFolderId'
  | 'reportFolderId'

const UPLOAD_FOLDER_FIELDS: UploadFolderField[] = [
  'dataFolderId',
  'submissionsFolderId',
  'reportFolderId',
]

/** The fields of an existing Upload Task, or empty fields for a new one. */
export function getUploadTypeFields(
  properties: UploadTaskProperties | undefined,
): UploadTypeFields {
  return {
    sourceId: properties?.sourceId ?? '',
    dataStorageLocationId: properties?.dataStorageLocationId?.toString() ?? '',
    dataFolderId: properties?.dataFolderId ?? '',
    submissionsFolderId: properties?.submissionsFolderId ?? '',
    reportFolderId: properties?.reportFolderId ?? '',
    sidecarSchemaId: properties?.sidecarSchemaId ?? '',
    reportSchemaId: properties?.reportSchemaId ?? '',
    executorId: properties?.executorId ?? '',
    heartbeatSeconds: properties?.heartbeatSeconds?.toString() ?? '',
    onErrorNotifyPrincipalId: properties?.onErrorNotifyPrincipalId,
    hasNextTask: properties?.nextTaskTemplate != null,
    nextTaskDataType: properties?.nextTaskTemplate?.dataType ?? '',
    nextTaskExecutorId: properties?.nextTaskTemplate?.executorId ?? '',
    nextTaskAssigneePrincipalId:
      properties?.nextTaskTemplate?.assigneePrincipalId,
  }
}

/** Whether a next task's name, if any, contains {@link BATCH_ID_VARIABLE}, as the server requires. */
export function isNextTaskDataTypeValid(nextTaskDataType: string) {
  return !nextTaskDataType || nextTaskDataType.includes(BATCH_ID_VARIABLE)
}

/** Whether a storage location ID, if any, is a positive whole number. */
export function isDataStorageLocationIdValid(dataStorageLocationId: string) {
  return isValidTaskIdInput(dataStorageLocationId, { allowEmpty: true })
}

/** Whether a heartbeat, if any, is a whole number of seconds within {@link HEARTBEAT_SECONDS_BOUNDS}. */
export function isHeartbeatSecondsValid(heartbeatSeconds: string) {
  return (
    !heartbeatSeconds.trim() ||
    isWholeNumberWithin(heartbeatSeconds, HEARTBEAT_SECONDS_BOUNDS)
  )
}

/** Whether every required Upload Task field is filled in, and every field is well formed. */
export function isUploadTypeFieldsValid(fields: UploadTypeFields) {
  return (
    !!fields.sourceId.trim() &&
    isValidTaskIdInput(fields.dataStorageLocationId) &&
    UPLOAD_FOLDER_FIELDS.every(field => !!fields[field].trim()) &&
    !!fields.sidecarSchemaId.trim() &&
    !!fields.executorId.trim() &&
    isHeartbeatSecondsValid(fields.heartbeatSeconds) &&
    (!fields.hasNextTask ||
      (!!fields.nextTaskDataType.trim() &&
        isNextTaskDataTypeValid(fields.nextTaskDataType) &&
        !!fields.nextTaskExecutorId.trim()))
  )
}

export type BuildUploadTaskPayloadArgs = {
  /** The task being edited, if any. Server-managed fields (taskId, etag, etc.) are carried over. */
  existingTask?: CurationTask
  projectId: string
  dataType: string
  instructions: string
  assigneePrincipalId: string | undefined
  uploadTypeFields: UploadTypeFields
  /** The user saving the task, who consents to its executors acting as them and so becomes its run-as user. */
  runAsPrincipalId: string
}

/**
 * Builds the `CurationTask` payload for creating or updating an Upload Task from the create/edit
 * task form's field state.
 */
export function buildUploadTaskPayload(
  args: BuildUploadTaskPayloadArgs,
): CurationTask {
  const {
    existingTask,
    projectId,
    dataType,
    instructions,
    assigneePrincipalId,
    uploadTypeFields: fields,
    runAsPrincipalId,
  } = args

  const taskProperties: UploadTaskProperties = {
    concreteType:
      UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties,
    sourceId: fields.sourceId.trim(),
    dataStorageLocationId: parseTaskIdInput(fields.dataStorageLocationId),
    dataFolderId: fields.dataFolderId.trim(),
    submissionsFolderId: fields.submissionsFolderId.trim(),
    reportFolderId: fields.reportFolderId.trim(),
    sidecarSchemaId: fields.sidecarSchemaId.trim(),
    reportSchemaId: fields.reportSchemaId.trim() || undefined,
    executorId: fields.executorId.trim(),
    runAsPrincipalId: Number(runAsPrincipalId),
    heartbeatSeconds: fields.heartbeatSeconds.trim()
      ? Number(fields.heartbeatSeconds)
      : undefined,
    onErrorNotifyPrincipalId: fields.onErrorNotifyPrincipalId,
    nextTaskTemplate: fields.hasNextTask
      ? {
          dataType: fields.nextTaskDataType.trim(),
          executorId: fields.nextTaskExecutorId.trim(),
          assigneePrincipalId: fields.nextTaskAssigneePrincipalId,
          // The task's error contact hears about the tasks it chains to as well
          onErrorNotifyPrincipalId: fields.onErrorNotifyPrincipalId,
        }
      : undefined,
  }

  return {
    ...existingTask,
    projectId,
    dataType: dataType.trim() || undefined,
    instructions: instructions.trim() || undefined,
    assigneePrincipalId: assigneePrincipalId || undefined,
    taskProperties,
  }
}
