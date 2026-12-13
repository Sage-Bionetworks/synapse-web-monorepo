import {
  createMockNextTaskExecutorExchangePolicy,
  createMockOAuthClientTokenExchangePolicy,
  createMockUploadTaskBundle,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import {
  getCurationTaskHandlers,
  getOAuthClientExchangePolicyHandlers,
  getTaskExecutorHandlers,
} from '@/mocks/msw/handlers/curationTaskHandlers'
import { getEntityPermissionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import {
  CREATE_UPLOAD_TASK_PAGE_TITLE,
  EDIT_CURATION_TASK_PAGE_DESCRIPTION,
  EDIT_CURATION_TASK_PAGE_TITLE,
  FILL_IN_UPLOAD_TASK_DETAILS_DESCRIPTION,
} from '../utils/constants'
import UploadTaskForm, { UploadTaskFormProps } from './UploadTaskForm'

const uploadTaskBundle = createMockUploadTaskBundle()
const uploadTaskWithNextTask = createMockUploadTaskBundle({
  taskProperties: {
    ...uploadTaskBundle.task!.taskProperties!,
    concreteType:
      'org.sagebionetworks.repo.model.curation.execution.UploadTaskProperties',
    nextTaskTemplate: {
      dataType: '${sourceId}_samplesheet_${batchId}',
      executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
    },
  },
}).task!

const meta: Meta<UploadTaskFormProps & { isAuthenticated: boolean }> = {
  title: 'Synapse/Entity/MetadataTask/UploadTaskForm',
  component: UploadTaskForm,
  args: {
    isAuthenticated: true,
    onCreated: fn(),
    onSaved: fn(),
    onDeleted: fn(),
    onExit: fn(),
  },
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        curationTask: getCurationTaskHandlers({
          bundle: uploadTaskBundle,
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        taskExecutor: getTaskExecutorHandlers({
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        exchangePolicy: getOAuthClientExchangePolicyHandlers({
          policies: [
            createMockOAuthClientTokenExchangePolicy(),
            createMockNextTaskExecutorExchangePolicy(),
          ],
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
        entityPermissions: [
          getEntityPermissionsHandler(MOCK_REPO_ORIGIN, {
            canDelete: true,
            canEdit: true,
          }),
        ],
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

/** Type an executor ID, e.g. `rapid-intake`, to see its preview; any other ID is not registered. */
export const Create: Story = {
  args: {
    projectId: 'syn123',
    pageTitle: CREATE_UPLOAD_TASK_PAGE_TITLE,
    pageDescription: FILL_IN_UPLOAD_TASK_DETAILS_DESCRIPTION,
    onBack: fn(),
  },
}

export const Edit: Story = {
  args: {
    task: uploadTaskWithNextTask,
    pageTitle: EDIT_CURATION_TASK_PAGE_TITLE,
    pageDescription: EDIT_CURATION_TASK_PAGE_DESCRIPTION,
    onCancel: fn(),
  },
}

export const EditWithUnregisteredExecutor: Story = {
  args: {
    ...Edit.args,
    task: {
      ...uploadTaskBundle.task,
      taskProperties: {
        ...uploadTaskBundle.task!.taskProperties!,
        concreteType:
          'org.sagebionetworks.repo.model.curation.execution.UploadTaskProperties',
        executorId: `${MOCK_TASK_EXECUTOR_ID}-retired`,
      },
    },
  },
}

export const SaveRejectedByServer: Story = {
  args: Edit.args,
  parameters: {
    msw: {
      handlers: {
        curationTask: [
          http.put(`${MOCK_REPO_ORIGIN}/repo/v1/curation/task/:taskId`, () =>
            HttpResponse.json(
              {
                reason: `The executor '${MOCK_NEXT_TASK_EXECUTOR_ID}' does not support ExternalExecutionTaskProperties.`,
              },
              { status: 400 },
            ),
          ),
          ...getCurationTaskHandlers({
            bundle: uploadTaskBundle,
            backendOrigin: MOCK_REPO_ORIGIN,
          }),
        ],
      },
    },
  },
}
