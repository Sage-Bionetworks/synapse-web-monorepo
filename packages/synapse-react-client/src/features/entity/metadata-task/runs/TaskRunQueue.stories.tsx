import {
  createMockTaskRun,
  createMockTaskRunContext,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TRACEPARENT,
} from '@/mocks/curation/mockCurationTask'
import {
  getTaskRunHandlers,
  getTaskRunQueueHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_USER_ID_2 } from '@/mocks/user/mock_user_profile'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { TaskRunState } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { TaskRunQueue } from './TaskRunQueue'

const submittedBy = MOCK_USER_ID_2.toString()

/** Runs of two tasks: three that need attention, one running and one pending, two to a page. */
const runs = [
  createMockTaskRun({
    runId: 14,
    taskId: 1,
    submittedBy,
    state: TaskRunState.NEEDS_ATTENTION,
    batchId: 'batch-014',
    message: 'The executor answered 500 after 5 attempts.',
    traceparent: MOCK_TRACEPARENT,
  }),
  createMockTaskRun({
    runId: 13,
    taskId: 2,
    submittedBy,
    state: TaskRunState.RUNNING,
    executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
    batchId: 'batch-013',
    traceparent: MOCK_TRACEPARENT,
  }),
  createMockTaskRun({
    runId: 12,
    taskId: 2,
    submittedBy,
    state: TaskRunState.NEEDS_ATTENTION,
    executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
    batchId: 'batch-012',
  }),
  createMockTaskRun({
    runId: 11,
    taskId: 1,
    submittedBy,
    batchId: 'batch-011',
  }),
  createMockTaskRun({
    runId: 10,
    taskId: 1,
    submittedBy,
    state: TaskRunState.NEEDS_ATTENTION,
    batchId: 'batch-010',
  }),
]

/** ACT's list of every task's runs; pass `&globals=stack:local` as an ACT member to list a real stack's. */
const meta: Meta<{ isAuthenticated: boolean }> = {
  title: 'Synapse/Entity/MetadataTask/TaskRunQueue',
  component: TaskRunQueue,
  args: { isAuthenticated: true },
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: {
      handlers: {
        taskRunQueue: getTaskRunQueueHandlers({
          runs,
          pageSize: 2,
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        taskRun: getTaskRunHandlers({
          runContext: createMockTaskRunContext(),
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

export const NeedsAttention: Story = {}

export const NoRuns: Story = {
  parameters: {
    msw: {
      handlers: {
        taskRunQueue: getTaskRunQueueHandlers({
          runs: [],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
