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
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  CurationTask,
  TaskStatus,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  getTaskExecutorNotFoundMessage,
  NEXT_TASK_DATA_TYPE_INVALID_MESSAGE,
  NEXT_TASK_EXECUTOR_ID_LABEL,
  NEXT_TASK_TOGGLE_LABEL,
  RUN_AS_REPLACED_WARNING,
  TASK_EXECUTOR_NO_EXCHANGE_POLICY_MESSAGE,
  TASK_ID_FIELD_INVALID_ERROR_MESSAGE,
  UPLOAD_DATA_FOLDER_LABEL,
  UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL,
  UPLOAD_HEARTBEAT_SECONDS_LABEL,
  UPLOAD_REPORT_FOLDER_LABEL,
  UPLOAD_SOURCE_ID_LABEL,
  UPLOAD_SUBMISSIONS_FOLDER_LABEL,
} from '../utils/constants'
import UploadTaskForm, { UploadTaskFormProps } from './UploadTaskForm'

vi.mock('@/components/UserSearchBox/UserSearchBox', () => ({
  default: ({
    inputId,
    onChange,
  }: {
    inputId: string
    onChange: (id: string | null) => void
  }) => (
    <button data-testid={inputId} onClick={() => onChange(SELECTED_USER_ID)}>
      Select User
    </button>
  ),
}))

vi.mock('@/components/EntityFinder/EntityIdTextField', () => ({
  default: ({
    label,
    value,
    onChange,
  }: {
    label: string
    value: string
    onChange: (value: string) => void
  }) => (
    <input
      aria-label={label}
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  ),
}))

const SELECTED_USER_ID = '1111'
const ASSIGNEE_INPUT_ID = 'create-task-assignee'
const NEXT_TASK_ASSIGNEE_INPUT_ID = 'upload-task-next-task-assignee'
const ERROR_CONTACT_INPUT_ID = 'upload-task-error-contact'
const UPLOAD_TASK_TYPE =
  UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const editTask = createMockUploadTaskBundle().task!

const onCreate = vi.fn<(task: CurationTask) => void>()
const onUpdate = vi.fn<(task: CurationTask) => void>()
const onUpdateStatus = vi.fn<(status: TaskStatus) => void>()

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    ...getCurationTaskHandlers({
      bundle: createMockUploadTaskBundle(),
      onCreate,
      onUpdate,
      onUpdateStatus,
    }),
    ...getTaskExecutorHandlers(),
    ...getOAuthClientExchangePolicyHandlers({
      policies: [
        createMockOAuthClientTokenExchangePolicy(),
        createMockNextTaskExecutorExchangePolicy(),
      ],
    }),
    getEntityPermissionsHandler(REPO_ORIGIN, {
      canDelete: true,
      canEdit: true,
    }),
  )
})

function renderForm(props: UploadTaskFormProps = {}) {
  render(<UploadTaskForm {...props} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

/** A field's label also holds its description. */
function startsWith(label: string) {
  return new RegExp(`^${label}`)
}

function getConsentCheckbox() {
  return screen.getByRole('checkbox', { name: /i consent to/i })
}

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  { withAssignee = true } = {},
) {
  await user.type(screen.getByLabelText(/task name/i), 'RAPID intake')
  await user.type(screen.getByLabelText(/^instructions/i), 'Upload a batch')
  if (withAssignee) {
    await user.click(screen.getByTestId(ASSIGNEE_INPUT_ID))
  }
  await user.type(
    screen.getByLabelText(startsWith(UPLOAD_SOURCE_ID_LABEL)),
    'site-a',
  )
  await user.type(
    screen.getByLabelText(startsWith(UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL)),
    '4321',
  )
  await user.type(screen.getByLabelText(UPLOAD_DATA_FOLDER_LABEL), 'syn1001')
  await user.type(
    screen.getByLabelText(UPLOAD_SUBMISSIONS_FOLDER_LABEL),
    'syn1002',
  )
  await user.type(screen.getByLabelText(UPLOAD_REPORT_FOLDER_LABEL), 'syn1003')
  await user.type(
    screen.getByRole('textbox', { name: /sidecar schema/i }),
    'org.sagebionetworks-rapid.sidecar-1.0.0',
  )
  await user.type(
    screen.getByRole('textbox', { name: /^executor id/i }),
    MOCK_TASK_EXECUTOR_ID,
  )
  await screen.findByText('RAPID Intake')
}

describe('UploadTaskForm', () => {
  describe('create mode', () => {
    it('offers consent once the executor is found, and keeps Create disabled until it is given', async () => {
      const user = renderForm({ projectId: 'syn123' })
      const createButton = screen.getByRole('button', { name: /create/i })
      expect(getConsentCheckbox()).toBeDisabled()

      await fillRequiredFields(user)
      expect(getConsentCheckbox()).toBeEnabled()
      expect(createButton).toBeDisabled()

      await user.click(getConsentCheckbox())
      expect(createButton).toBeEnabled()
    })

    it('keeps Create disabled while the task has no assignee, since no one could submit to it', async () => {
      const user = renderForm({ projectId: 'syn123' })
      await fillRequiredFields(user, { withAssignee: false })

      // call under test
      await user.click(getConsentCheckbox())

      expect(screen.getByRole('button', { name: /create/i })).toBeDisabled()
    })

    it('says that a data storage location ID must be a positive whole number', async () => {
      const user = renderForm({ projectId: 'syn123' })

      // call under test
      await user.type(
        screen.getByLabelText(
          startsWith(UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL),
        ),
        'abc',
      )

      screen.getByText(TASK_ID_FIELD_INVALID_ERROR_MESSAGE)
    })

    it('says that a heartbeat must be a whole number from 600 to 86400 seconds, and blocks Create', async () => {
      const user = renderForm({ projectId: 'syn123' })
      await fillRequiredFields(user)
      await user.click(getConsentCheckbox())
      expect(screen.getByRole('button', { name: /create/i })).toBeEnabled()

      // call under test
      await user.type(
        screen.getByLabelText(startsWith(UPLOAD_HEARTBEAT_SECONDS_LABEL)),
        '599',
      )

      screen.getByText('Must be a whole number from 600 to 86400')
      expect(screen.getByRole('button', { name: /create/i })).toBeDisabled()
    })

    it("previews the executor's description and its client's scopes in the consent", async () => {
      const user = renderForm({ projectId: 'syn123' })

      // call under test
      await user.type(
        screen.getByRole('textbox', { name: /^executor id/i }),
        MOCK_TASK_EXECUTOR_ID,
      )

      expect(await screen.findByText('RAPID Intake')).toBeInTheDocument()
      expect(screen.getByText('view')).toBeInTheDocument()
      expect(screen.getByText('download')).toBeInTheDocument()
      expect(screen.getByText('modify')).toBeInTheDocument()
      expect(getConsentCheckbox()).toBeEnabled()
      expect(getConsentCheckbox()).toHaveAccessibleName(
        "I consent to rapid-intake (RAPID Intake) acting as me with view, download, and modify for this task's runs",
      )
    })

    it("says that an executor whose client has no exchange policy can't run until ACT sets one, and blocks consent", async () => {
      server.use(...getOAuthClientExchangePolicyHandlers({ policies: [] }))
      const user = renderForm({ projectId: 'syn123' })

      // call under test
      await user.type(
        screen.getByRole('textbox', { name: /^executor id/i }),
        MOCK_TASK_EXECUTOR_ID,
      )

      expect(
        await screen.findByText(TASK_EXECUTOR_NO_EXCHANGE_POLICY_MESSAGE),
      ).toBeInTheDocument()
      expect(screen.getByText('RAPID Intake')).toBeInTheDocument()
      expect(screen.queryByText('view')).not.toBeInTheDocument()
      expect(getConsentCheckbox()).toBeDisabled()
    })

    it('shows that an executor ID is not registered, and blocks consent', async () => {
      const user = renderForm({ projectId: 'syn123' })

      await user.type(
        screen.getByRole('textbox', { name: /^executor id/i }),
        'unknown',
      )

      expect(
        await screen.findByText(getTaskExecutorNotFoundMessage('unknown')),
      ).toBeInTheDocument()
      expect(getConsentCheckbox()).toBeDisabled()
    })

    it.each<
      [string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>]
    >([
      [
        'the executor ID changes',
        user =>
          user.type(
            screen.getByRole('textbox', { name: /^executor id/i }),
            '-v2',
          ),
      ],
      [
        'a next task is turned on',
        user =>
          user.click(
            screen.getByRole('checkbox', { name: NEXT_TASK_TOGGLE_LABEL }),
          ),
      ],
    ])('withdraws consent when %s', async (_, change) => {
      const user = renderForm({ projectId: 'syn123' })
      await fillRequiredFields(user)
      await user.click(getConsentCheckbox())
      expect(getConsentCheckbox()).toBeChecked()

      // call under test
      await change(user)

      expect(getConsentCheckbox()).not.toBeChecked()
    })

    it("withdraws consent when the next task's executor changes", async () => {
      const user = renderForm({ projectId: 'syn123' })
      await fillRequiredFields(user)
      await user.click(
        screen.getByRole('checkbox', { name: NEXT_TASK_TOGGLE_LABEL }),
      )
      await user.type(
        screen.getByRole('textbox', {
          name: new RegExp(`^${NEXT_TASK_EXECUTOR_ID_LABEL}`),
        }),
        MOCK_NEXT_TASK_EXECUTOR_ID,
      )
      await screen.findByText('RAPID Sample Sheet')
      await user.click(getConsentCheckbox())
      expect(getConsentCheckbox()).toBeChecked()

      // call under test
      await user.type(
        screen.getByRole('textbox', {
          name: new RegExp(`^${NEXT_TASK_EXECUTOR_ID_LABEL}`),
        }),
        '-v2',
      )

      expect(getConsentCheckbox()).not.toBeChecked()
    })

    it('requires the next task name to contain ${batchId}', async () => {
      const user = renderForm({ projectId: 'syn123' })
      await fillRequiredFields(user)
      await user.click(screen.getByRole('checkbox', { name: /next task/i }))
      await user.type(
        screen.getByRole('textbox', { name: /^next task executor id/i }),
        MOCK_NEXT_TASK_EXECUTOR_ID,
      )
      await screen.findByText('RAPID Sample Sheet')
      await user.click(getConsentCheckbox())

      await user.click(screen.getByLabelText(/next task name/i))
      await user.paste('samplesheet_batch')

      expect(
        screen.getByText(NEXT_TASK_DATA_TYPE_INVALID_MESSAGE),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /create/i })).toBeDisabled()

      await user.paste('_${batchId}')

      expect(
        screen.queryByText(NEXT_TASK_DATA_TYPE_INVALID_MESSAGE),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /create/i })).toBeEnabled()
    })

    it('creates the task run as the current user, with its heartbeat, error contact and next task', async () => {
      const onCreated = vi.fn()
      const user = renderForm({ projectId: 'syn123', onCreated })
      await fillRequiredFields(user)
      await user.type(
        screen.getByRole('textbox', { name: /report schema/i }),
        'org.sagebionetworks-rapid.report-1.0.0',
      )
      await user.type(
        screen.getByLabelText(startsWith(UPLOAD_HEARTBEAT_SECONDS_LABEL)),
        '1800',
      )
      await user.click(screen.getByRole('checkbox', { name: /next task/i }))
      await user.click(screen.getByLabelText(/next task name/i))
      await user.paste('${sourceId}_samplesheet_${batchId}')
      await user.type(
        screen.getByRole('textbox', { name: /^next task executor id/i }),
        MOCK_NEXT_TASK_EXECUTOR_ID,
      )
      await user.click(screen.getByTestId(NEXT_TASK_ASSIGNEE_INPUT_ID))
      await user.click(screen.getByTestId(ERROR_CONTACT_INPUT_ID))
      await screen.findByText('RAPID Sample Sheet')
      expect(getConsentCheckbox()).toHaveAccessibleName(
        "I consent to rapid-intake (RAPID Intake) acting as me with view, download, and modify for this task's runs, and to rapid-samplesheet (RAPID Sample Sheet) acting as me with view and download for the runs of the next tasks it creates",
      )
      await user.click(getConsentCheckbox())

      // call under test
      await user.click(screen.getByRole('button', { name: /create/i }))

      await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
      expect(onCreate).toHaveBeenCalledTimes(1)
      expect(onCreate.mock.calls[0][0]).toEqual({
        projectId: 'syn123',
        dataType: 'RAPID intake',
        instructions: 'Upload a batch',
        assigneePrincipalId: SELECTED_USER_ID,
        taskProperties: {
          concreteType: UPLOAD_TASK_TYPE,
          sourceId: 'site-a',
          dataStorageLocationId: 4321,
          dataFolderId: 'syn1001',
          submissionsFolderId: 'syn1002',
          reportFolderId: 'syn1003',
          sidecarSchemaId: 'org.sagebionetworks-rapid.sidecar-1.0.0',
          reportSchemaId: 'org.sagebionetworks-rapid.report-1.0.0',
          executorId: MOCK_TASK_EXECUTOR_ID,
          runAsPrincipalId: MOCK_USER_ID,
          heartbeatSeconds: 1800,
          onErrorNotifyPrincipalId: SELECTED_USER_ID,
          nextTaskTemplate: {
            dataType: '${sourceId}_samplesheet_${batchId}',
            executorId: MOCK_NEXT_TASK_EXECUTOR_ID,
            assigneePrincipalId: SELECTED_USER_ID,
            onErrorNotifyPrincipalId: SELECTED_USER_ID,
          },
        },
      })
      expect(onUpdateStatus).not.toHaveBeenCalled()
    })

    it('shows the reason the server rejected the task', async () => {
      const reason =
        "The executor 'rapid-intake' does not support UploadTaskProperties."
      server.use(
        http.post(`${REPO_ORIGIN}/repo/v1/curation/task`, () =>
          HttpResponse.json({ reason }, { status: 400 }),
        ),
      )
      const onCreated = vi.fn()
      const user = renderForm({ projectId: 'syn123', onCreated })
      await fillRequiredFields(user)
      await user.click(getConsentCheckbox())

      // call under test
      await user.click(screen.getByRole('button', { name: /create/i }))

      expect(await screen.findByText(reason)).toBeInTheDocument()
      expect(onCreated).not.toHaveBeenCalled()
    })
  })

  describe('edit mode', () => {
    it('prefills the Upload Task fields from the task', async () => {
      renderForm({ task: editTask })

      expect(
        screen.getByLabelText(startsWith(UPLOAD_SOURCE_ID_LABEL)),
      ).toHaveValue('site-a')
      expect(
        screen.getByLabelText(
          startsWith(UPLOAD_DATA_STORAGE_LOCATION_ID_LABEL),
        ),
      ).toHaveValue('4321')
      expect(screen.getByLabelText(UPLOAD_DATA_FOLDER_LABEL)).toHaveValue(
        'syn1001',
      )
      expect(
        screen.getByLabelText(UPLOAD_SUBMISSIONS_FOLDER_LABEL),
      ).toHaveValue('syn1002')
      expect(screen.getByLabelText(UPLOAD_REPORT_FOLDER_LABEL)).toHaveValue(
        'syn1003',
      )
      expect(
        screen.getByRole('textbox', { name: /sidecar schema/i }),
      ).toHaveValue('org.sagebionetworks-rapid.sidecar-1.0.0')
      expect(
        screen.getByRole('textbox', { name: /^executor id/i }),
      ).toHaveValue(MOCK_TASK_EXECUTOR_ID)
      expect(await screen.findByText('RAPID Intake')).toBeInTheDocument()
      expect(
        screen.queryByText(RUN_AS_REPLACED_WARNING),
      ).not.toBeInTheDocument()
    })

    it('saves the changed task with consent recorded as the current user', async () => {
      const onSaved = vi.fn()
      const user = renderForm({ task: editTask, onSaved })
      await screen.findByText('RAPID Intake')
      await user.clear(
        screen.getByLabelText(startsWith(UPLOAD_SOURCE_ID_LABEL)),
      )
      await user.type(
        screen.getByLabelText(startsWith(UPLOAD_SOURCE_ID_LABEL)),
        'site-b',
      )
      await user.click(getConsentCheckbox())

      // call under test
      await user.click(screen.getByRole('button', { name: /^save$/i }))

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
      expect(onUpdate.mock.calls[0][0]).toEqual({
        ...editTask,
        taskProperties: {
          ...editTask.taskProperties,
          sourceId: 'site-b',
        },
      })
    })

    it('makes the current user the run-as user of a task run as another user, once they consent', async () => {
      const taskRunAsAnotherUser = {
        ...editTask,
        taskProperties: {
          ...editTask.taskProperties!,
          concreteType: UPLOAD_TASK_TYPE,
          runAsPrincipalId: 2222,
        },
      }
      const onSaved = vi.fn()
      const user = renderForm({ task: taskRunAsAnotherUser, onSaved })
      expect(
        await screen.findByText(RUN_AS_REPLACED_WARNING),
      ).toBeInTheDocument()
      await screen.findByText('RAPID Intake')
      const saveButton = screen.getByRole('button', { name: /^save$/i })
      expect(saveButton).toBeDisabled()
      await user.click(getConsentCheckbox())

      // call under test
      await user.click(saveButton)

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
      expect(onUpdate.mock.calls[0][0]).toEqual({
        ...taskRunAsAnotherUser,
        taskProperties: {
          ...taskRunAsAnotherUser.taskProperties,
          runAsPrincipalId: MOCK_USER_ID,
        },
      })
    })
  })
})
