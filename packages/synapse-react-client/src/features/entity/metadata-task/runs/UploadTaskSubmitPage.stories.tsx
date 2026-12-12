import {
  createMockUploadTaskBundle,
  MOCK_CURATION_TASK_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getTaskRunHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import {
  UploadTaskSubmitPage,
  UploadTaskSubmitPageProps,
} from './UploadTaskSubmitPage'

/** Pass `&args=taskId:<id>` with `&globals=stack:local` to submit to a real Upload Task. */
const meta: Meta<UploadTaskSubmitPageProps & { isAuthenticated: boolean }> = {
  title: 'Synapse/Entity/MetadataTask/UploadTaskSubmitPage',
  component: UploadTaskSubmitPage,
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
        taskRun: getTaskRunHandlers({ backendOrigin: MOCK_REPO_ORIGIN }),
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

export const Submit: Story = {}

/** Upload any JSON file, attest and submit: the server refuses a sidecar that does not match the schema. */
export const SubmissionRefused: Story = {
  parameters: {
    msw: {
      handlers: {
        taskRun: [
          http.post(
            `${MOCK_REPO_ORIGIN}/repo/v1/curation/task/:taskId/submission`,
            () =>
              HttpResponse.json(
                {
                  reason:
                    "The sidecar does not match the schema 'org.sagebionetworks-rapid.sidecar-1.0.0': #: required key [batchId] not found",
                },
                { status: 400 },
              ),
          ),
        ],
      },
    },
  },
}
