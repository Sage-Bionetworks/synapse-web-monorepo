import {
  createMockCirroTaskExecutorRegistration,
  createMockTaskExecutorRegistration,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import { getTaskExecutorHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import {
  TaskExecutorEditor,
  TaskExecutorEditorProps,
} from './TaskExecutorEditor'

/** Pass `&args=executorId:<id>` to edit a registration; omit it to register a new executor. */
const meta: Meta<TaskExecutorEditorProps & { isAuthenticated: boolean }> = {
  title: 'Governance/Task Executor Editor',
  component: TaskExecutorEditor,
  args: { isAuthenticated: true, onSaved: fn(), onCancel: fn() },
  argTypes: { executorId: { control: 'text' } },
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        taskExecutor: getTaskExecutorHandlers({
          executors: [
            createMockTaskExecutorRegistration(),
            createMockCirroTaskExecutorRegistration(),
          ],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

export const Register: Story = {}

export const EditHttpsExecutor: Story = {
  args: { executorId: MOCK_TASK_EXECUTOR_ID },
}

export const EditCirroExecutor: Story = {
  args: { executorId: MOCK_NEXT_TASK_EXECUTOR_ID },
}

/** Fill in the form and register: the server rejects the OAuth client. */
export const RegisterRejectedByServer: Story = {
  parameters: {
    msw: {
      handlers: {
        taskExecutor: [
          http.post(`${MOCK_REPO_ORIGIN}/repo/v1/curation/executor`, () =>
            HttpResponse.json(
              {
                reason:
                  'The oauthClientId must name an existing, verified OAuth client.',
              },
              { status: 400 },
            ),
          ),
        ],
      },
    },
  },
}
