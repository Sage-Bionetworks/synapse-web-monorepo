import {
  CurationTaskProperties,
  instanceOfUploadTaskProperties,
  TaskExecutorRegistration,
} from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { getRunAsConsentLabel } from '../utils/constants'
import { useTaskExecutorInput } from './TaskExecutorField'
import {
  getUploadTypeFields,
  isUploadTypeFieldsValid,
  UploadTypeFields,
} from './utils/buildUploadTaskPayload'

type EditableUploadTypeFields = Omit<
  UploadTypeFields,
  'executorId' | 'nextTaskExecutorId'
>

function describeConsent(executor: TaskExecutorRegistration) {
  const scopes = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    executor.scopes ?? [],
  )
  const name = executor.description
    ? `${executor.executorId} (${executor.description})`
    : executor.executorId
  return `${name} acting as me with ${scopes}`
}

/**
 * Owns the Upload Task-specific fields of `UploadTaskForm`: their values, the registrations their
 * executor IDs name, and the user's consent to those executors acting as them. The consent covers
 * the consent text as it reads when it is given, so any change to the executors, their scopes or the
 * next task withdraws it.
 */
export function useUploadTypeFields(
  taskProperties: CurationTaskProperties | undefined,
) {
  const initialProperties =
    taskProperties && instanceOfUploadTaskProperties(taskProperties)
      ? taskProperties
      : undefined
  const [editableFields, setEditableFields] =
    useState<EditableUploadTypeFields>(() =>
      getUploadTypeFields(initialProperties),
    )
  const executorInput = useTaskExecutorInput(
    initialProperties?.executorId ?? '',
  )
  const nextTaskExecutorInput = useTaskExecutorInput(
    initialProperties?.nextTaskTemplate?.executorId ?? '',
  )
  const [consentedTo, setConsentedTo] = useState<string>()

  const fields: UploadTypeFields = {
    ...editableFields,
    executorId: executorInput.executorId,
    nextTaskExecutorId: nextTaskExecutorInput.executorId,
  }
  const nextTaskExecutor = fields.hasNextTask
    ? nextTaskExecutorInput.executor
    : undefined
  // Consent can only be given once every executor the task names is registered.
  const consentLabel =
    executorInput.executor && (!fields.hasNextTask || nextTaskExecutor)
      ? getRunAsConsentLabel(
          describeConsent(executorInput.executor),
          nextTaskExecutor && describeConsent(nextTaskExecutor),
        )
      : undefined
  const hasConsented = consentLabel != null && consentedTo === consentLabel

  function updateFields(update: Partial<EditableUploadTypeFields>) {
    setEditableFields(current => ({ ...current, ...update }))
  }

  function setHasConsented(consented: boolean) {
    setConsentedTo(consented ? consentLabel : undefined)
  }

  return {
    fields,
    updateFields,
    executorInput,
    nextTaskExecutorInput,
    /** The text the user consents to, or undefined while an executor the task names is not registered. */
    consentLabel,
    hasConsented,
    setHasConsented,
    /** The run-as user the task had when it was opened, if any. */
    initialRunAsPrincipalId: initialProperties?.runAsPrincipalId,
    isValid: isUploadTypeFieldsValid(fields) && hasConsented,
  }
}
