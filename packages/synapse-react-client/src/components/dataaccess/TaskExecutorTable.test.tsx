import {
  createMockCirroTaskExecutorRegistration,
  createMockTaskExecutorRegistration,
  MOCK_NEXT_TASK_EXECUTOR_ID,
  MOCK_TASK_EXECUTOR_ID,
} from '@/mocks/curation/mockCurationTask'
import { getTaskExecutorHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useParams } from 'react-router'
import {
  EXCHANGE_POLICY_LINK_LABEL,
  getTaskExecutorExchangePolicyPath,
  NEW_TASK_EXECUTOR_PATH,
  REGISTER_TASK_EXECUTOR_LABEL,
  TASK_EXECUTOR_ROUTE,
  TASK_EXECUTORS_PATH,
  TaskExecutorTable,
} from './TaskExecutorTable'

const EXECUTOR_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/curation/executor/:executorId`

const httpsExecutor = createMockTaskExecutorRegistration()
const cirroExecutor = createMockCirroTaskExecutorRegistration()
const onDelete = vi.fn()

function EditorProbe() {
  const { executorId } = useParams()
  return <div>Editing {executorId}</div>
}

function renderTable() {
  const router = createMemoryRouter(
    [
      { path: TASK_EXECUTORS_PATH, element: <TaskExecutorTable /> },
      { path: NEW_TASK_EXECUTOR_PATH, element: <div>New executor</div> },
      { path: `/${TASK_EXECUTOR_ROUTE}`, element: <EditorProbe /> },
    ],
    { initialEntries: [TASK_EXECUTORS_PATH] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

async function getRow(executorId: string) {
  const link = await screen.findByRole('link', { name: executorId })
  return link.closest('tr')!
}

beforeEach(() => {
  vi.clearAllMocks()
  server.use(
    ...getTaskExecutorHandlers({
      executors: [httpsExecutor, cirroExecutor],
      onDelete,
    }),
  )
})

describe('TaskExecutorTable', () => {
  it('lists each registration with its launch type, URL and task types', async () => {
    // call under test
    renderTable()

    const httpsRow = within(await getRow(MOCK_TASK_EXECUTOR_ID))
    httpsRow.getByText('https')
    httpsRow.getByText(httpsExecutor.endpointUrl!)
    httpsRow.getByText('Upload')
    httpsRow.getByText(httpsExecutor.description!)

    const cirroRow = within(await getRow(MOCK_NEXT_TASK_EXECUTOR_ID))
    cirroRow.getByText('cirro')
    cirroRow.getByText(cirroExecutor.launch!.launchUrl!)
    cirroRow.getByText('External Execution')
    expect(
      screen.queryByRole('button', { name: /^Sort by/ }),
    ).not.toBeInTheDocument()
  })

  it('pages through the registrations', async () => {
    server.use(
      ...getTaskExecutorHandlers({
        executors: [httpsExecutor, cirroExecutor],
        pageSize: 1,
      }),
    )
    const user = renderTable()
    await getRow(MOCK_TASK_EXECUTOR_ID)
    expect(
      screen.queryByRole('link', { name: MOCK_NEXT_TASK_EXECUTOR_ID }),
    ).not.toBeInTheDocument()

    // call under test
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await getRow(MOCK_NEXT_TASK_EXECUTOR_ID)
    expect(
      screen.queryByRole('button', { name: 'Load more' }),
    ).not.toBeInTheDocument()
  })

  it('opens the editor of a registration', async () => {
    const user = renderTable()

    // call under test
    await user.click(
      await screen.findByRole('link', { name: MOCK_NEXT_TASK_EXECUTOR_ID }),
    )

    await screen.findByText(`Editing ${MOCK_NEXT_TASK_EXECUTOR_ID}`)
  })

  it("links each registration to its OAuth client's exchange policy", async () => {
    renderTable()

    for (const executor of [httpsExecutor, cirroExecutor]) {
      const row = within(await getRow(executor.executorId!))
      expect(
        row.getByRole('link', { name: EXCHANGE_POLICY_LINK_LABEL }),
      ).toHaveAttribute(
        'href',
        getTaskExecutorExchangePolicyPath(executor.oauthClientId!),
      )
    }
  })

  it('opens a new registration', async () => {
    const user = renderTable()

    // call under test
    await user.click(
      await screen.findByRole('button', { name: REGISTER_TASK_EXECUTOR_LABEL }),
    )

    await screen.findByText('New executor')
  })

  it('deletes a registration once the deletion is confirmed', async () => {
    const user = renderTable()
    const row = within(await getRow(MOCK_TASK_EXECUTOR_ID))
    await user.click(row.getByRole('button', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('dialog'))
    dialog.getByText(MOCK_TASK_EXECUTOR_ID)

    // call under test
    await user.click(dialog.getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(MOCK_TASK_EXECUTOR_ID)
  })

  it('does not delete a registration when the deletion is cancelled', async () => {
    const user = renderTable()
    const row = within(await getRow(MOCK_TASK_EXECUTOR_ID))
    await user.click(row.getByRole('button', { name: 'Delete' }))

    // call under test
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('shows the reason the server refused a deletion', async () => {
    const reason =
      'Only the Access and Compliance Team or an administrator may change an executor registration.'
    server.use(
      http.delete(EXECUTOR_URL, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const user = renderTable()
    const row = within(await getRow(MOCK_TASK_EXECUTOR_ID))
    await user.click(row.getByRole('button', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('dialog'))

    // call under test
    await user.click(dialog.getByRole('button', { name: 'Delete' }))

    await dialog.findByText(reason)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('says when no executor is registered', async () => {
    server.use(...getTaskExecutorHandlers({ executors: [] }))

    // call under test
    renderTable()

    await screen.findByText('No task executors are registered.')
  })

  it('shows the reason the list could not be loaded', async () => {
    const reason = 'You must be logged in to list executor registrations.'
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/curation/executor/list`,
        () => HttpResponse.json({ reason }, { status: 401 }),
      ),
    )

    // call under test
    renderTable()

    await screen.findByText(reason)
  })
})
