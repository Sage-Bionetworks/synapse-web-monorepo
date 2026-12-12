import {
  createMockExternalExecutionTaskBundle,
  createMockTaskRun,
  createMockTaskRuns,
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ID,
  MOCK_NEXT_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { TaskRunTrigger } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { TaskRunList, TaskRunListProps } from './TaskRunList'

/** Pass `&args=taskId:<id>` with `&globals=stack:local` to list a real task's runs. */
const meta: Meta<TaskRunListProps & { isAuthenticated: boolean }> = {
  title: 'Synapse/Entity/MetadataTask/TaskRunList',
  component: TaskRunList,
  args: {
    isAuthenticated: true,
    taskId: MOCK_CURATION_TASK_ID,
    onExit: fn(),
  },
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: {
      handlers: {
        curationTask: getCurationTaskHandlers({
          bundle: createMockUploadTaskBundle(),
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        taskRun: getTaskRunHandlers({
          runs: createMockTaskRuns(),
          pageSize: 3,
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

/** An Upload Task's runs in each state, three to a page. */
export const UploadTaskRuns: Story = {}

/** The run-as user of an External Execution task can start a run. */
export const ExternalTaskRuns: Story = {
  parameters: {
    msw: {
      handlers: {
        curationTask: getCurationTaskHandlers({
          bundle: createMockExternalExecutionTaskBundle(),
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        taskRun: getTaskRunHandlers({
          runs: [
            createMockTaskRun({
              trigger: TaskRunTrigger.ON_COMPLETED,
              executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
              submittedBy: undefined,
              submissionEntityId: undefined,
              submissionVersionNumber: undefined,
            }),
          ],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}

export const NoRuns: Story = {
  parameters: {
    msw: {
      handlers: {
        taskRun: getTaskRunHandlers({
          runs: [],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
