import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { CreateTeamRequest, Team } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  CREATE_TEAM_CONFLICT_TEXT,
  CREATE_TEAM_EMPTY_NAME_TEXT,
  CreateTeamDialog,
  getTeamCreatedText,
} from './CreateTeamDialog'

vi.mock('@/components/ToastMessage/ToastMessage')

const CREATE_TEAM_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/team`

const onClose = vi.fn()
const onCreated = vi.fn()
const onCreateRequest = vi.fn<(body: CreateTeamRequest) => void>()

function useCreateTeamHandler() {
  server.use(
    http.post<never, CreateTeamRequest>(
      CREATE_TEAM_URL,
      async ({ request }) => {
        const body = await request.json()
        onCreateRequest(body)
        return HttpResponse.json({ ...body, id: '555' } as Team, {
          status: 201,
        })
      },
    ),
  )
}

function renderDialog() {
  render(<CreateTeamDialog open onClose={onClose} onCreated={onCreated} />, {
    wrapper: createWrapper(),
  })
}

async function submitName(name: string) {
  const user = userEvent.setup()
  if (name) {
    await user.type(screen.getByLabelText('Team Name'), name)
  }
  await user.click(screen.getByRole('button', { name: 'OK' }))
}

describe('CreateTeamDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a closed team, shows a toast, closes and reports the team', async () => {
    useCreateTeamHandler()
    renderDialog()

    await submitName('My Team')

    await waitFor(() =>
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({ id: '555', name: 'My Team' }),
      ),
    )
    expect(onCreateRequest).toHaveBeenCalledWith({
      name: 'My Team',
      canPublicJoin: false,
    })
    expect(displayToast).toHaveBeenCalledWith(
      getTeamCreatedText('My Team'),
      'success',
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('sends the trimmed name when Enter is pressed', async () => {
    useCreateTeamHandler()
    renderDialog()

    await userEvent
      .setup()
      .type(screen.getByLabelText('Team Name'), '  My Team  {Enter}')

    await waitFor(() =>
      expect(onCreateRequest).toHaveBeenCalledWith({
        name: 'My Team',
        canPublicJoin: false,
      }),
    )
  })

  it('shows the conflict text when the name is taken', async () => {
    server.use(
      http.post(CREATE_TEAM_URL, () =>
        HttpResponse.json({ reason: 'Conflict' }, { status: 409 }),
      ),
    )
    renderDialog()

    await submitName('Taken')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      CREATE_TEAM_CONFLICT_TEXT,
    )
    expect(onCreated).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the server message for other errors', async () => {
    server.use(
      http.post(CREATE_TEAM_URL, () =>
        HttpResponse.json({ reason: 'Something broke' }, { status: 500 }),
      ),
    )
    renderDialog()

    await submitName('Any')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something broke',
    )
  })

  it.each(['', '   '])(
    'asks for a name instead of creating a team named %j',
    async name => {
      useCreateTeamHandler()
      renderDialog()

      await submitName(name)

      expect(screen.getByRole('alert')).toHaveTextContent(
        CREATE_TEAM_EMPTY_NAME_TEXT,
      )
      expect(onCreateRequest).not.toHaveBeenCalled()
    },
  )

  it('clears the name and the error on Cancel', async () => {
    renderDialog()
    await submitName('   ')
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalled()
    expect(screen.getByLabelText('Team Name')).toHaveValue('')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
