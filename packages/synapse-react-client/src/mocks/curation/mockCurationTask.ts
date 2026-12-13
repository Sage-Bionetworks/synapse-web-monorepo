import { MOCK_USER_ID, MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import {
  CurationTask,
  ExternalExecutionTaskPropertiesConcreteTypeEnum,
  OAuthClientTokenExchangePolicy,
  OAuthScope,
  TaskBundle,
  TaskExecutorRegistration,
  TaskRun,
  TaskRunContext,
  TaskRunEvent,
  TaskRunEventType,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
  TaskStatus,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'

export const MOCK_CURATION_TASK_ID = 123
export const MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID = '456'
export const MOCK_CURATION_TASK_FILE_VIEW_ID = 'syn999'
export const MOCK_CURATION_TASK_DESTINATION_TASK_ID = 789
export const MOCK_TASK_EXECUTOR_ID = 'rapid-intake'
export const MOCK_NEXT_TASK_EXECUTOR_ID = 'rapid-samplesheet'
export const MOCK_TASK_RUN_ID = 321
export const MOCK_TRACE_ID = '0af7651916cd43dd8448eb211c80319c'
export const MOCK_TRACEPARENT = `00-${MOCK_TRACE_ID}-b7ad6b7169203331-01`
/** An executor's trace URL template that opens a run's trace in the CloudWatch console's X-Ray view. */
export const MOCK_XRAY_TRACE_URL_TEMPLATE =
  'https://console.aws.amazon.com/cloudwatch/home#xray:traces/{xrayTraceId}'

/**
 * Creates a mock TaskBundle suitable for use in tests. Defaults to a
 * FileBasedMetadataTaskProperties task assigned to MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID.
 */
export function createMockTaskBundle(
  taskOverrides: Partial<CurationTask> = {},
  statusOverrides: Partial<TaskStatus> = {},
): TaskBundle {
  return {
    task: {
      taskId: MOCK_CURATION_TASK_ID,
      assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
      taskProperties: {
        concreteType:
          'org.sagebionetworks.repo.model.curation.metadata.FileBasedMetadataTaskProperties',
        fileViewId: MOCK_CURATION_TASK_FILE_VIEW_ID,
        suggestedAuthorizationMode: 'SESSION_OWNER',
      },
      ...taskOverrides,
    },
    status: {
      taskId: MOCK_CURATION_TASK_ID,
      ...statusOverrides,
    },
  } as TaskBundle
}

/**
 * Creates a mock TaskBundle for an executable (Compute Data) task. Defaults to a
 * SampleSheetGenerationExecutionProperties task with a destination task set.
 */
export function createMockExecutableTaskBundle(
  taskOverrides: Partial<CurationTask> = {},
  statusOverrides: Partial<TaskStatus> = {},
): TaskBundle {
  return {
    task: {
      taskId: MOCK_CURATION_TASK_ID,
      assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
      taskProperties: {
        concreteType:
          'org.sagebionetworks.repo.model.curation.execution.SampleSheetGenerationExecutionProperties',
        destinationTaskId: MOCK_CURATION_TASK_DESTINATION_TASK_ID,
      },
      ...taskOverrides,
    },
    status: {
      taskId: MOCK_CURATION_TASK_ID,
      ...statusOverrides,
    },
  } as TaskBundle
}

/** Creates a mock registration of an https executor that runs Upload Tasks. */
export function createMockTaskExecutorRegistration(
  overrides: Partial<TaskExecutorRegistration> = {},
): TaskExecutorRegistration {
  return {
    executorId: MOCK_TASK_EXECUTOR_ID,
    oauthClientId: '1001',
    endpointUrl:
      'https://abc123.execute-api.us-east-1.amazonaws.com/prod/invoke',
    supportedTaskProperties: [
      UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties,
    ],
    description: 'RAPID Intake',
    createdBy: '3350396',
    createdOn: '2026-12-01T00:00:00.000Z',
    modifiedOn: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

/** Creates a mock registration of an executor that runs the External Execution tasks an Upload Task chains to. */
export function createMockNextTaskExecutorRegistration(
  overrides: Partial<TaskExecutorRegistration> = {},
): TaskExecutorRegistration {
  return createMockTaskExecutorRegistration({
    executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
    oauthClientId: '1002',
    endpointUrl:
      'https://def456.execute-api.us-east-1.amazonaws.com/prod/invoke',
    supportedTaskProperties: [
      ExternalExecutionTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_ExternalExecutionTaskProperties,
    ],
    description: 'RAPID Sample Sheet',
    ...overrides,
  })
}

/**
 * Creates a mock TaskBundle for an Upload Task run as MOCK_USER_ID by MOCK_TASK_EXECUTOR_ID, with no
 * next task.
 */
export function createMockUploadTaskBundle(
  taskOverrides: Partial<CurationTask> = {},
  statusOverrides: Partial<TaskStatus> = {},
): TaskBundle {
  return {
    task: {
      taskId: MOCK_CURATION_TASK_ID,
      etag: 'upload-task-etag',
      projectId: 'syn123',
      dataType: 'rapid_intake',
      instructions: 'Upload each batch with its sidecar.',
      assigneePrincipalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
      taskProperties: {
        concreteType:
          UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties,
        sourceId: 'site-a',
        dataStorageLocationId: 4321,
        dataFolderId: 'syn1001',
        submissionsFolderId: 'syn1002',
        reportFolderId: 'syn1003',
        sidecarSchemaId: 'org.sagebionetworks-rapid.sidecar-1.0.0',
        reportSchemaId: 'org.sagebionetworks-rapid.report-1.0.0',
        executorId: MOCK_TASK_EXECUTOR_ID,
        runAsPrincipalId: MOCK_USER_ID,
      },
      ...taskOverrides,
    },
    status: {
      taskId: MOCK_CURATION_TASK_ID,
      etag: 'upload-task-etag',
      state: 'NOT_STARTED',
      ...statusOverrides,
    },
  }
}

/** Creates a mock PENDING run of an Upload Task, started by a submission. */
export function createMockTaskRun(overrides: Partial<TaskRun> = {}): TaskRun {
  return {
    runId: MOCK_TASK_RUN_ID,
    taskId: MOCK_CURATION_TASK_ID,
    trigger: TaskRunTrigger.SUBMISSION,
    submittedBy: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
    runAs: MOCK_USER_ID.toString(),
    executorId: MOCK_TASK_EXECUTOR_ID,
    state: TaskRunState.PENDING,
    progress: 0,
    submissionEntityId: 'syn1004',
    submissionVersionNumber: 1,
    batchId: 'batch-001',
    attestationTextVersion: '1',
    createdOn: '2026-12-02T00:00:00.000Z',
    modifiedOn: '2026-12-02T00:00:00.000Z',
    ...overrides,
  }
}

/** Creates a mock TaskRunContext of {@link createMockTaskRun} and its Upload Task. */
export function createMockTaskRunContext(
  runOverrides: Partial<TaskRun> = {},
): TaskRunContext {
  return {
    run: createMockTaskRun(runOverrides),
    task: createMockUploadTaskBundle().task,
  }
}

/** Creates a mock registration of an executor that Synapse launches on Cirro. */
export function createMockCirroTaskExecutorRegistration(
  overrides: Partial<TaskExecutorRegistration> = {},
): TaskExecutorRegistration {
  return createMockNextTaskExecutorRegistration({
    endpointUrl: undefined,
    launch: {
      launchUrl: 'https://cirro.example.org/launch',
      cirroClientId: 'cirro-client',
      loginUrl: 'https://cirro.example.org/login',
      redirectUri: 'https://cirro.example.org/callback',
      projectId: 'cirro-project',
      pipelineId: 'rapid-qc',
    },
    ...overrides,
  })
}

export const MOCK_INPUT_TASK_ID = 77
export const MOCK_INPUT_RUN_ID = 88

/**
 * Creates a mock TaskBundle for the External Execution task that a run of an Upload Task chained
 * to, run as MOCK_USER_ID by MOCK_NEXT_TASK_EXECUTOR_ID.
 */
export function createMockExternalExecutionTaskBundle(
  taskOverrides: Partial<CurationTask> = {},
): TaskBundle {
  return createMockUploadTaskBundle({
    dataType: 'qc:site-a:batch-001',
    instructions: 'Check the batch on Cirro.',
    taskProperties: {
      concreteType:
        ExternalExecutionTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_ExternalExecutionTaskProperties,
      executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
      runAsPrincipalId: MOCK_USER_ID,
      inputTaskId: MOCK_INPUT_TASK_ID,
      inputRunId: MOCK_INPUT_RUN_ID,
    },
    ...taskOverrides,
  })
}

/** Creates mock runs of an Upload Task in each state, newest first. */
export function createMockTaskRuns(): TaskRun[] {
  const submittedBy = MOCK_USER_ID_2.toString()
  return [
    createMockTaskRun({
      runId: MOCK_TASK_RUN_ID + 3,
      batchId: 'batch-004',
      submittedBy,
    }),
    createMockTaskRun({
      runId: MOCK_TASK_RUN_ID + 2,
      batchId: 'batch-003',
      submittedBy,
      state: TaskRunState.RUNNING,
      progress: 40,
      message: 'registering the batch files',
    }),
    createMockTaskRun({
      runId: MOCK_TASK_RUN_ID + 1,
      batchId: 'batch-002',
      submittedBy,
      state: TaskRunState.NEEDS_ATTENTION,
      message: 'The executor answered 500 after 5 attempts.',
    }),
    createMockTaskRun({
      batchId: 'batch-001',
      submittedBy,
      state: TaskRunState.COMPLETED,
      outcome: TaskRunOutcome.SUCCEEDED,
      progress: 100,
      message: 'published the report',
    }),
  ]
}

/**
 * Creates mock events of {@link createMockTaskRun}'s run, oldest first, as its executor answers its
 * second invocation and completes it.
 */
export function createMockTaskRunEvents(): TaskRunEvent[] {
  const event = (
    eventId: number,
    type: TaskRunEvent['type'],
    overrides: Partial<TaskRunEvent> = {},
  ): TaskRunEvent => ({
    eventId,
    runId: MOCK_TASK_RUN_ID,
    type,
    occurredOn: `2026-12-02T00:00:0${eventId}.000Z`,
    ...overrides,
  })
  return [
    event(1, TaskRunEventType.SUBMITTED, {
      principalId: MOCK_CURATION_TASK_ASSIGNEE_PRINCIPAL_ID,
    }),
    event(2, TaskRunEventType.INVOCATION_ATTEMPTED, {
      attempt: 1,
      httpStatus: 503,
    }),
    event(3, TaskRunEventType.INVOCATION_ATTEMPTED, {
      attempt: 2,
      httpStatus: 202,
    }),
    event(4, TaskRunEventType.STARTED),
    event(5, TaskRunEventType.TOKEN_EXCHANGED),
    event(6, TaskRunEventType.STATUS_REPORTED, {
      message: 'registering the batch files',
    }),
    event(7, TaskRunEventType.COMPLETED, { message: 'published the report' }),
    event(8, TaskRunEventType.TOKENS_REVOKED),
  ]
}

/** Creates a mock token exchange policy of {@link createMockTaskExecutorRegistration}'s OAuth client. */
export function createMockOAuthClientTokenExchangePolicy(
  overrides: Partial<OAuthClientTokenExchangePolicy> = {},
): OAuthClientTokenExchangePolicy {
  return {
    clientId: createMockTaskExecutorRegistration().oauthClientId,
    maxScopes: [OAuthScope.view, OAuthScope.download, OAuthScope.modify],
    subjectTokenLifetimeSeconds: 300,
    accessTokenLifetimeSeconds: 3600,
    allowRefresh: true,
    maxDelegationLifetimeSeconds: 86400,
    allowExecutionConsent: true,
    etag: 'exchange-policy-etag',
    modifiedOn: '2026-12-01T00:00:00.000Z',
    modifiedBy: '3350396',
    ...overrides,
  }
}

/** Creates a mock token exchange policy of {@link createMockNextTaskExecutorRegistration}'s OAuth client. */
export function createMockNextTaskExecutorExchangePolicy(): OAuthClientTokenExchangePolicy {
  return createMockOAuthClientTokenExchangePolicy({
    clientId: createMockNextTaskExecutorRegistration().oauthClientId,
    maxScopes: [OAuthScope.view, OAuthScope.download],
  })
}
