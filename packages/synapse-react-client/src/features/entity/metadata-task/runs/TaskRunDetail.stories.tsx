import {
  createMockExternalExecutionTaskBundle,
  createMockTaskRun,
  createMockTaskRunContext,
  MOCK_CURATION_TASK_ID,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_RUN_ID,
} from '@/mocks/curation/mockCurationTask'
import { getTaskRunHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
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
