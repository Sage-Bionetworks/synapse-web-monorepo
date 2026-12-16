import {
  createMockCirroTaskExecutorRegistration,
  createMockTaskExecutorRegistration,
} from '@/mocks/curation/mockCurationTask'
import { getTaskExecutorHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { TaskExecutorTable } from './TaskExecutorTable'

const meta: Meta<{ isAuthenticated: boolean }> = {
  title: 'Governance/Task Executors Table',
  component: TaskExecutorTable,
  args: { isAuthenticated: true },
  parameters: {
    stack: 'mock',
    withRouter: true,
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

export const Demo: Story = {}

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: {
        taskExecutor: getTaskExecutorHandlers({
          executors: [],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: {
        taskExecutor: [
          http.post(`${MOCK_REPO_ORIGIN}/repo/v1/curation/executor/list`, () =>
            HttpResponse.json(
              {
                reason: 'You must be logged in to list executor registrations.',
              },
              { status: 401 },
            ),
          ),
        ],
      },
    },
  },
}

/** Delete fails: the dialog shows the server's reason. */
export const DeleteRejectedByServer: Story = {
  parameters: {
    msw: {
      handlers: {
        taskExecutor: [
          http.delete(
            `${MOCK_REPO_ORIGIN}/repo/v1/curation/executor/:executorId`,
            () =>
              HttpResponse.json(
                {
                  reason:
                    'Only the Access and Compliance Team or an administrator may change an executor registration.',
                },
                { status: 403 },
              ),
          ),
          ...getTaskExecutorHandlers({ backendOrigin: MOCK_REPO_ORIGIN }),
        ],
      },
    },
  },
}
