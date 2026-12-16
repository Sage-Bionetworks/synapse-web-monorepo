import { createMockUploadTaskBundle } from '@/mocks/curation/mockCurationTask'
import {
  UploadTaskProperties,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import {
  buildUploadTaskPayload,
  getUploadTypeFields,
  isDataStorageLocationIdValid,
  isHeartbeatSecondsValid,
  isUploadTypeFieldsValid,
  UploadTypeFields,
} from './buildUploadTaskPayload'

const UPLOAD_TASK_TYPE =
  UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties

const VALID: UploadTypeFields = {
  sourceId: 'site-a',
  dataStorageLocationId: '4321',
  dataFolderId: 'syn1001',
  submissionsFolderId: 'syn1002',
  reportFolderId: 'syn1003',
  sidecarSchemaId: 'org.sagebionetworks-rapid.sidecar-1.0.0',
  reportSchemaId: '',
  executorId: 'rapid-intake',
  heartbeatSeconds: '',
  onErrorNotifyPrincipalId: undefined,
  hasNextTask: false,
  nextTaskDataType: '',
  nextTaskExecutorId: '',
  nextTaskAssigneePrincipalId: undefined,
}

const VALID_WITH_NEXT_TASK: UploadTypeFields = {
  ...VALID,
  hasNextTask: true,
  nextTaskDataType: 'samplesheet_${batchId}',
  nextTaskExecutorId: 'rapid-samplesheet',
}

describe('isUploadTypeFieldsValid', () => {
  it.each<[string, UploadTypeFields]>([
    ['every required field', VALID],
    ['a report schema', { ...VALID, reportSchemaId: 'report-1.0.0' }],
    ['a next task', VALID_WITH_NEXT_TASK],
    ['a heartbeat', { ...VALID, heartbeatSeconds: '3600' }],
    [
      'next task fields while there is no next task',
      { ...VALID_WITH_NEXT_TASK, hasNextTask: false, nextTaskDataType: 'x' },
    ],
  ])('accepts %s', (_, fields) => {
    // call under test
    expect(isUploadTypeFieldsValid(fields)).toBe(true)
  })

  it.each<[string, Partial<UploadTypeFields>]>([
    ['a blank source ID', { sourceId: '  ' }],
    ['no data storage location ID', { dataStorageLocationId: '' }],
    ['a data storage location ID of 0', { dataStorageLocationId: '0' }],
    [
      'a non-numeric data storage location ID',
      { dataStorageLocationId: 'abc' },
    ],
    ['a blank data folder', { dataFolderId: ' ' }],
    ['a blank submissions folder', { submissionsFolderId: ' ' }],
    ['a blank report folder', { reportFolderId: ' ' }],
    ['a blank sidecar schema', { sidecarSchemaId: ' ' }],
    ['a blank executor ID', { executorId: ' ' }],
    ['a heartbeat out of bounds', { heartbeatSeconds: '599' }],
  ])('rejects %s', (_, change) => {
    // call under test
    expect(isUploadTypeFieldsValid({ ...VALID, ...change })).toBe(false)
  })

  it.each<[string, Partial<UploadTypeFields>]>([
    ['a blank next task name', { nextTaskDataType: '  ' }],
    [
      'a next task name without ${batchId}',
      { nextTaskDataType: 'samplesheet' },
    ],
    ['a blank next task executor ID', { nextTaskExecutorId: ' ' }],
  ])('rejects a next task with %s', (_, change) => {
    // call under test
    expect(
      isUploadTypeFieldsValid({ ...VALID_WITH_NEXT_TASK, ...change }),
    ).toBe(false)
  })
})

describe('isDataStorageLocationIdValid', () => {
  it.each([
    ['', true],
    ['4321', true],
    ['0', false],
    ['abc', false],
  ])(
    'treats %j as %s, since the field is checked as it is typed',
    (id, valid) => {
      // call under test
      expect(isDataStorageLocationIdValid(id)).toBe(valid)
    },
  )
})

describe('isHeartbeatSecondsValid', () => {
  it.each<[string, boolean]>([
    ['', true],
    ['  ', true],
    ['600', true],
    ['86400', true],
    ['599', false],
    ['86401', false],
    ['900.5', false],
    ['ten minutes', false],
  ])('%j -> %s', (heartbeatSeconds, expected) => {
    // call under test
    expect(isHeartbeatSecondsValid(heartbeatSeconds)).toBe(expected)
  })
})

describe('getUploadTypeFields', () => {
  it('starts a new task with empty fields', () => {
    // call under test
    expect(getUploadTypeFields(undefined)).toEqual({
      sourceId: '',
      dataStorageLocationId: '',
      dataFolderId: '',
      submissionsFolderId: '',
      reportFolderId: '',
      sidecarSchemaId: '',
      reportSchemaId: '',
      executorId: '',
      heartbeatSeconds: '',
      onErrorNotifyPrincipalId: undefined,
      hasNextTask: false,
      nextTaskDataType: '',
      nextTaskExecutorId: '',
      nextTaskAssigneePrincipalId: undefined,
    })
  })

  it("reads an existing task's fields, with its next task", () => {
    const properties: UploadTaskProperties = {
      ...(createMockUploadTaskBundle().task!
        .taskProperties as UploadTaskProperties),
      nextTaskTemplate: {
        dataType: 'samplesheet_${batchId}',
        executorId: 'rapid-samplesheet',
        assigneePrincipalId: '1111',
      },
      heartbeatSeconds: 1800,
      onErrorNotifyPrincipalId: '4444',
    }

    // call under test
    expect(getUploadTypeFields(properties)).toEqual({
      sourceId: 'site-a',
      dataStorageLocationId: '4321',
      dataFolderId: 'syn1001',
      submissionsFolderId: 'syn1002',
      reportFolderId: 'syn1003',
      sidecarSchemaId: 'org.sagebionetworks-rapid.sidecar-1.0.0',
      reportSchemaId: 'org.sagebionetworks-rapid.report-1.0.0',
      executorId: 'rapid-intake',
      heartbeatSeconds: '1800',
      onErrorNotifyPrincipalId: '4444',
      hasNextTask: true,
      nextTaskDataType: 'samplesheet_${batchId}',
      nextTaskExecutorId: 'rapid-samplesheet',
      nextTaskAssigneePrincipalId: '1111',
    })
  })
})

describe('buildUploadTaskPayload', () => {
  it('builds a new task, trimmed, that runs as the saving user with its next task, both with its error contact', () => {
    // call under test
    const payload = buildUploadTaskPayload({
      projectId: 'syn123',
      dataType: ' RAPID intake ',
      instructions: ' Upload a batch ',
      assigneePrincipalId: '1111',
      uploadTypeFields: {
        ...VALID_WITH_NEXT_TASK,
        sourceId: ' site-a ',
        dataStorageLocationId: ' 4321 ',
        reportSchemaId: ' report-1.0.0 ',
        executorId: ' rapid-intake ',
        heartbeatSeconds: ' 1800 ',
        onErrorNotifyPrincipalId: '4444',
        nextTaskDataType: ' samplesheet_${batchId} ',
        nextTaskExecutorId: ' rapid-samplesheet ',
        nextTaskAssigneePrincipalId: '2222',
      },
      runAsPrincipalId: '3333',
    })

    expect(payload).toEqual({
      projectId: 'syn123',
      dataType: 'RAPID intake',
      instructions: 'Upload a batch',
      assigneePrincipalId: '1111',
      taskProperties: {
        concreteType: UPLOAD_TASK_TYPE,
        sourceId: 'site-a',
        dataStorageLocationId: 4321,
        dataFolderId: 'syn1001',
        submissionsFolderId: 'syn1002',
        reportFolderId: 'syn1003',
        sidecarSchemaId: 'org.sagebionetworks-rapid.sidecar-1.0.0',
        reportSchemaId: 'report-1.0.0',
        executorId: 'rapid-intake',
        runAsPrincipalId: 3333,
        heartbeatSeconds: 1800,
        onErrorNotifyPrincipalId: '4444',
        nextTaskTemplate: {
          dataType: 'samplesheet_${batchId}',
          executorId: 'rapid-samplesheet',
          assigneePrincipalId: '2222',
          onErrorNotifyPrincipalId: '4444',
        },
      },
    })
  })

  it('omits a blank report schema, heartbeat and the next task while there is none', () => {
    // call under test
    const payload = buildUploadTaskPayload({
      projectId: 'syn123',
      dataType: 'RAPID intake',
      instructions: '',
      assigneePrincipalId: undefined,
      uploadTypeFields: {
        ...VALID_WITH_NEXT_TASK,
        hasNextTask: false,
        reportSchemaId: '  ',
        heartbeatSeconds: ' ',
      },
      runAsPrincipalId: '3333',
    })

    expect(payload.taskProperties).toMatchObject({
      reportSchemaId: undefined,
      heartbeatSeconds: undefined,
      nextTaskTemplate: undefined,
    })
    expect(payload.instructions).toBeUndefined()
    expect(payload.assigneePrincipalId).toBeUndefined()
  })

  it("keeps an edited task's server fields, and makes the saving user its run-as user", () => {
    const existingTask = createMockUploadTaskBundle().task!
    const properties = existingTask.taskProperties as UploadTaskProperties

    // call under test
    const payload = buildUploadTaskPayload({
      existingTask,
      projectId: existingTask.projectId!,
      dataType: existingTask.dataType!,
      instructions: existingTask.instructions!,
      assigneePrincipalId: existingTask.assigneePrincipalId,
      uploadTypeFields: getUploadTypeFields(properties),
      runAsPrincipalId: '2222',
    })

    expect(payload).toEqual({
      ...existingTask,
      taskProperties: { ...properties, runAsPrincipalId: 2222 },
    })
  })
})
