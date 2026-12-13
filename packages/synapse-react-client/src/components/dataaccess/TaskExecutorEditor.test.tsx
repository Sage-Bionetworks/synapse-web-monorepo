import {
  createMockCirroTaskExecutorRegistration,
  createMockTaskExecutorRegistration,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_EXECUTOR_ID,
  MOCK_XRAY_TRACE_URL_TEMPLATE,
} from '@/mocks/curation/mockCurationTask'
import { getTaskExecutorHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  ExternalExecutionTaskPropertiesConcreteTypeEnum,
  TaskExecutorRegistration,
  UploadTaskPropertiesConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import {
  CIRRO_LAUNCH_URL_ONLY_NOTE,
  RESERVED_EXECUTOR_ID_MESSAGE,
  TaskExecutorEditor,
  TaskExecutorEditorProps,
  TRACE_URL_TEMPLATE_LABEL,
} from './TaskExecutorEditor'
import {
  EXCHANGE_POLICY_LINK_LABEL,
  getTaskExecutorExchangePolicyPath,
  NEW_TASK_EXECUTOR_SEGMENT,
  REGISTER_TASK_EXECUTOR_LABEL,
} from './TaskExecutorTable'

const UPLOAD =
  UploadTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_UploadTaskProperties
const EXTERNAL =
  ExternalExecutionTaskPropertiesConcreteTypeEnum.org_sagebionetworks_repo_model_curation_execution_ExternalExecutionTaskProperties

const httpsExecutor = createMockTaskExecutorRegistration()
const cirroExecutor = createMockCirroTaskExecutorRegistration()
const onCreate = vi.fn<(executor: TaskExecutorRegistration) => void>()
const onUpdate = vi.fn<(executor: TaskExecutorRegistration) => void>()
const onSaved = vi.fn()
const onCancel = vi.fn()

function renderEditor(props: Partial<TaskExecutorEditorProps> = {}) {
  render(
    <MemoryRouter>
      <TaskExecutorEditor onSaved={onSaved} onCancel={onCancel} {...props} />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  return userEvent.setup()
}

function getField(name: string) {
  return screen.getByRole('textbox', { name: new RegExp(`^${name}`) })
}

async function pickOptions(user: UserEvent, label: string, options: string[]) {
  await user.click(screen.getByRole('combobox', { name: new RegExp(label) }))
  for (const option of options) {
    await user.click(await screen.findByRole('option', { name: option }))
  }
  await user.keyboard('{Escape}')
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    ...getTaskExecutorHandlers({
      executors: [httpsExecutor, cirroExecutor],
      onCreate,
      onUpdate,
    }),
  )
})

describe('TaskExecutorEditor', () => {
  it('registers an https executor', async () => {
    const user = renderEditor()
    const registerButton = screen.getByRole('button', {
      name: REGISTER_TASK_EXECUTOR_LABEL,
    })
    await user.type(getField('Executor ID'), 'rapid-intake-2')
    await user.type(getField('OAuth Client ID'), '1003')
    await user.type(getField('Description'), 'RAPID Intake, second site')
    await user.type(
      getField('Endpoint URL'),
      'https://xyz789.execute-api.us-east-1.amazonaws.com/prod/invoke',
    )
    expect(registerButton).toBeDisabled()
    await pickOptions(user, 'Supported Task Types', ['Upload'])
    expect(registerButton).toBeEnabled()

    // call under test
    await user.click(registerButton)

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(onCreate).toHaveBeenCalledWith({
      executorId: 'rapid-intake-2',
      oauthClientId: '1003',
      description: 'RAPID Intake, second site',
      endpointUrl:
        'https://xyz789.execute-api.us-east-1.amazonaws.com/prod/invoke',
      supportedTaskProperties: [UPLOAD],
    })
  })

  it('registers a Cirro executor, saying that only the launch URL is used', async () => {
    const user = renderEditor()
    await user.type(getField('Executor ID'), 'cirro-qc')
    await user.type(getField('OAuth Client ID'), '1004')
    await user.type(getField('Endpoint URL'), 'https://example.org/invoke')
    expect(
      screen.queryByText(CIRRO_LAUNCH_URL_ONLY_NOTE),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Cirro launch' }))
    screen.getByText(CIRRO_LAUNCH_URL_ONLY_NOTE)
    expect(screen.queryByRole('textbox', { name: /^Endpoint URL/ })).toBeNull()
    await user.type(getField('Launch URL'), 'https://cirro.example.org/launch')
    await user.type(getField('Pipeline ID'), 'rapid-qc')
    await pickOptions(user, 'Supported Task Types', ['External Execution'])

    // call under test
    await user.click(
      screen.getByRole('button', { name: REGISTER_TASK_EXECUTOR_LABEL }),
    )

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(onCreate).toHaveBeenCalledWith({
      executorId: 'cirro-qc',
      oauthClientId: '1004',
      launch: {
        launchUrl: 'https://cirro.example.org/launch',
        pipelineId: 'rapid-qc',
      },
      supportedTaskProperties: [EXTERNAL],
    })
  })

  it("links a new registration's OAuth client to its exchange policy once the client is entered", async () => {
    const user = renderEditor()
    expect(
      screen.queryByRole('link', { name: EXCHANGE_POLICY_LINK_LABEL }),
    ).not.toBeInTheDocument()

    // call under test
    await user.type(getField('OAuth Client ID'), ' 1003 ')

    expect(
      screen.getByRole('link', { name: EXCHANGE_POLICY_LINK_LABEL }),
    ).toHaveAttribute('href', getTaskExecutorExchangePolicyPath('1003'))
  })

  it('edits a registration, keeping its executor ID and OAuth client', async () => {
    const user = renderEditor({ executorId: MOCK_TASK_EXECUTOR_ID })
    const description = await screen.findByDisplayValue(
      httpsExecutor.description!,
    )
    expect(getField('Executor ID')).toBeDisabled()
    expect(getField('OAuth Client ID')).toBeDisabled()
    await user.clear(description)
    await user.type(description, 'RAPID Intake v2')

    // call under test
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(onUpdate).toHaveBeenCalledWith(
      {
        executorId: MOCK_TASK_EXECUTOR_ID,
        oauthClientId: httpsExecutor.oauthClientId,
        description: 'RAPID Intake v2',
        endpointUrl: httpsExecutor.endpointUrl,
        supportedTaskProperties: [UPLOAD],
      },
      MOCK_TASK_EXECUTOR_ID,
    )
    expect(onCreate).not.toHaveBeenCalled()
  })

  it.each<[string, string, string | undefined]>([
    [
      'replaces',
      'https://traces.example.org/{{traceId}',
      'https://traces.example.org/{traceId}',
    ],
    ['clears', '', undefined],
  ])(
    "%s a registration's trace URL template",
    async (_, typed, traceUrlTemplate) => {
      server.use(
        ...getTaskExecutorHandlers({
          executors: [
            {
              ...httpsExecutor,
              traceUrlTemplate: MOCK_XRAY_TRACE_URL_TEMPLATE,
            },
          ],
          onUpdate,
        }),
      )
      const user = renderEditor({ executorId: MOCK_TASK_EXECUTOR_ID })
      const field = await screen.findByDisplayValue(
        MOCK_XRAY_TRACE_URL_TEMPLATE,
      )
      expect(field).toBe(getField(TRACE_URL_TEMPLATE_LABEL))
      await user.clear(field)
      if (typed) {
        await user.type(field, typed)
      }

      // call under test
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))

      await waitFor(() => expect(onSaved).toHaveBeenCalled())
      expect(onUpdate.mock.lastCall![0].traceUrlTemplate).toBe(traceUrlTemplate)
    },
  )

  it('loads every Cirro setting of a registration', async () => {
    // call under test
    renderEditor({ executorId: MOCK_NEXT_TASK_EXECUTOR_ID })

    const launch = cirroExecutor.launch!
    await screen.findByDisplayValue(launch.launchUrl!)
    for (const value of [
      launch.cirroClientId,
      launch.loginUrl,
      launch.redirectUri,
      launch.projectId,
      launch.pipelineId,
    ]) {
      screen.getByDisplayValue(value!)
    }
    expect(screen.getByRole('radio', { name: 'Cirro launch' })).toBeChecked()
  })

  it('shows the reason the server refused a registration', async () => {
    const reason =
      'The oauthClientId must name an existing, verified OAuth client.'
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/curation/executor`,
        () => HttpResponse.json({ reason }, { status: 400 }),
      ),
    )
    const user = renderEditor()
    await user.type(getField('Executor ID'), 'rapid-intake-2')
    await user.type(getField('OAuth Client ID'), '42')
    await user.type(getField('Endpoint URL'), 'https://example.org/invoke')
    await pickOptions(user, 'Supported Task Types', ['Upload'])

    // call under test
    await user.click(
      screen.getByRole('button', { name: REGISTER_TASK_EXECUTOR_LABEL }),
    )

    await screen.findByText(reason)
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('shows that the registration to edit does not exist', async () => {
    // call under test
    renderEditor({ executorId: 'retired-executor' })

    await screen.findByText(/The executor 'retired-executor' does not exist/)
    expect(
      screen.queryByRole('button', { name: 'Save Changes' }),
    ).not.toBeInTheDocument()
  })

  it('cancels without saving', async () => {
    const user = renderEditor()

    // call under test
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalled()
  })

  it.each([
    ['Executor ID', '   '],
    ['Executor ID', ` ${NEW_TASK_EXECUTOR_SEGMENT} `],
    ['OAuth Client ID', '   '],
    ['Endpoint URL', '   '],
  ])('keeps Register disabled while %s is %j', async (fieldName, value) => {
    const user = renderEditor()
    const valueOf = (name: string, valid: string) =>
      name === fieldName ? value : valid
    await user.type(
      getField('Executor ID'),
      valueOf('Executor ID', 'rapid-intake-2'),
    )
    await user.type(
      getField('OAuth Client ID'),
      valueOf('OAuth Client ID', '1003'),
    )
    await user.type(
      getField('Endpoint URL'),
      valueOf('Endpoint URL', 'https://example.org/invoke'),
    )

    // call under test
    await pickOptions(user, 'Supported Task Types', ['Upload'])

    expect(
      screen.getByRole('button', { name: REGISTER_TASK_EXECUTOR_LABEL }),
    ).toBeDisabled()
  })

  it('says why the ID that opens a new registration cannot be used', async () => {
    const user = renderEditor()

    // call under test
    await user.type(getField('Executor ID'), NEW_TASK_EXECUTOR_SEGMENT)

    screen.getByText(RESERVED_EXECUTOR_ID_MESSAGE)
  })

  it('reports unsaved changes until they are saved', async () => {
    const isEditingStore = createIsEditingStore()
    const isEditingWhenSaved = vi.fn<(isEditing: boolean) => void>()
    const { wrapperFn } = createWrapperAndQueryClient(undefined, isEditingStore)
    render(
      <MemoryRouter>
        <TaskExecutorEditor
          executorId={MOCK_TASK_EXECUTOR_ID}
          onSaved={() => {
            isEditingWhenSaved(isEditingStore.getSnapshot())
          }}
          onCancel={onCancel}
        />
      </MemoryRouter>,
      { wrapper: wrapperFn },
    )
    const user = userEvent.setup()
    const description = await screen.findByDisplayValue(
      httpsExecutor.description!,
    )
    expect(isEditingStore.getSnapshot()).toBe(false)

    await user.type(description, ' v2')
    expect(isEditingStore.getSnapshot()).toBe(true)

    // call under test
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(isEditingWhenSaved).toHaveBeenCalledWith(false))
  })
})
