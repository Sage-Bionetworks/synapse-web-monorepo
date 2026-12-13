import {
  createMockExternalExecutionTaskBundle,
  createMockTaskExecutorRegistration,
  createMockTaskRun,
  createMockTaskRunContext,
  MOCK_CURATION_TASK_ID,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_RUN_ID,
  MOCK_TRACEPARENT,
  MOCK_XRAY_TRACE_URL_TEMPLATE,
} from '@/mocks/curation/mockCurationTask'
import {
  getTaskExecutorHandlers,
  getTaskRunEventHandlers,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { getCurationTaskExecutorsFlagOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import {
  getCurrentUserACTMemberHandler,
  getUserProfileHandlers,
} from '@/mocks/msw/handlers/userProfileHandlers'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import {
  MOCK_PORTAL_ORIGIN,
  MOCK_REPO_ORIGIN,
} from '@/utils/functions/getEndpoint'
import {
  TaskRun,
  TaskRunOutcome,
  TaskRunState,
  TaskRunTrigger,
} from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { TaskRunDetail, TaskRunDetailProps } from './TaskRunDetail'

function withRun(run: Partial<TaskRun>) {
  return {
    msw: {
      handlers: {
        taskRun: getTaskRunHandlers({
          runContext: createMockTaskRunContext({
            submittedBy: MOCK_USER_ID_2.toString(),
            ...run,
          }),
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  }
}

/** Pass `&args=taskId:<id>;runId:<id>` with `&globals=stack:local` to follow a real run. */
const meta: Meta<TaskRunDetailProps & { isAuthenticated: boolean }> = {
  title: 'Synapse/Entity/MetadataTask/TaskRunDetail',
  component: TaskRunDetail,
  args: {
    isAuthenticated: true,
    taskId: MOCK_CURATION_TASK_ID,
    runId: MOCK_TASK_RUN_ID,
  },
  parameters: {
    stack: 'mock',
    withRouter: true,
    ...withRun({}),
  },
}
export default meta
type Story = StoryObj<typeof meta>

export const Pending: Story = {}

export const Running: Story = {
  parameters: withRun({
    state: TaskRunState.RUNNING,
    progress: 40,
    message: 'registering the batch files',
  }),
}

export const Succeeded: Story = {
  parameters: withRun({
    state: TaskRunState.COMPLETED,
    outcome: TaskRunOutcome.SUCCEEDED,
    progress: 100,
    message: 'published the report',
  }),
}

export const NeedsAttention: Story = {
  parameters: withRun({
    state: TaskRunState.NEEDS_ATTENTION,
    message:
      "The run-as user has not consented to the executor 'rapid-intake'.",
  }),
}

/** A run of the task an Upload Task's run chained to, linking its input task and run. */
export const ChainedRun: Story = {
  parameters: {
    msw: {
      handlers: {
        taskRun: getTaskRunHandlers({
          runContext: {
            run: createMockTaskRun({
              trigger: TaskRunTrigger.ON_COMPLETED,
              executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
              state: TaskRunState.COMPLETED,
              outcome: TaskRunOutcome.SUCCEEDED_WITH_FINDINGS,
              progress: 100,
              message: 'two samples failed QC',
              submittedBy: undefined,
              submissionEntityId: undefined,
              submissionVersionNumber: undefined,
              attestationTextVersion: undefined,
            }),
            task: createMockExternalExecutionTaskBundle().task,
          },
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}

/**
 * A completed run's events, and its trace linked to its executor's trace view, while
 * CURATION_TASK_EXECUTORS is on.
 */
export const EventsAndTrace: Story = {
  parameters: {
    msw: {
      handlers: {
        ...withRun({
          state: TaskRunState.COMPLETED,
          outcome: TaskRunOutcome.SUCCEEDED,
          progress: 100,
          message: 'published the report',
          traceparent: MOCK_TRACEPARENT,
        }).msw.handlers,
        taskRunEvents: getTaskRunEventHandlers({
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        taskExecutor: getTaskExecutorHandlers({
          executors: [
            createMockTaskExecutorRegistration({
              traceUrlTemplate: MOCK_XRAY_TRACE_URL_TEMPLATE,
            }),
          ],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        featureFlags: [
          getCurationTaskExecutorsFlagOverride(true, MOCK_PORTAL_ORIGIN),
        ],
      },
    },
  },
}

/** ACT can cancel a run that isn't COMPLETED while CURATION_TASK_EXECUTORS is on. */
export const CancelAsACT: Story = {
  parameters: {
    msw: {
      handlers: {
        ...withRun({
          state: TaskRunState.NEEDS_ATTENTION,
          message: 'The executor answered 500 after 5 attempts.',
        }).msw.handlers,
        taskRunEvents: getTaskRunEventHandlers({
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        userProfile: [
          getCurrentUserACTMemberHandler(MOCK_REPO_ORIGIN, true),
          ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
        ],
        featureFlags: [
          getCurationTaskExecutorsFlagOverride(true, MOCK_PORTAL_ORIGIN),
        ],
      },
    },
  },
}
