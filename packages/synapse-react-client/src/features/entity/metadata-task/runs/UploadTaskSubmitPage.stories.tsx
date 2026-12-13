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

/** Upload any JSON file, attest and submit: the submission's job fails for a sidecar that does not match the schema. */
export const SubmissionRefused: Story = {
  parameters: {
    msw: {
      handlers: {
        taskRun: getTaskRunHandlers({
          submissionErrorMessage:
            "The sidecar's entry at #/files/2 does not match the schema 'org.sagebionetworks-rapid.sidecar-1.0.0': required key [path] not found",
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
