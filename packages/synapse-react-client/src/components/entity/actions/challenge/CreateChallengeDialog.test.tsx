import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { mockActTeam } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { getChallengeAreaPath } from '@/utils/places/ChallengePlaceToken'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import CreateChallengeDialog, {
  CHALLENGE_CREATED_MESSAGE,
  CREATE_CHALLENGE_BUTTON_TEXT,
} from './CreateChallengeDialog'
import {
  PARTICIPANT_TEAM_LABEL,
  SELECT_PARTICIPANT_TEAM_TITLE,
} from './SelectParticipantTeamDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const PROJECT_ID = 'syn40'
const CREATE_CHALLENGE_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/challenge`

const START_PATH = '/Synapse:syn40/files'

function Location() {
  const location = useLocation()
  return <p>{`Location: ${location.pathname}`}</p>
}

function renderDialog() {
  const onClose = vi.fn()
  const Wrapper = createWrapper()
  render(
    <Wrapper>
      <MemoryRouter initialEntries={[START_PATH]}>
        <CreateChallengeDialog open onClose={onClose} projectId={PROJECT_ID} />
        <Routes>
          <Route path="*" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  )
  return { onClose }
}

async function selectParticipantTeam(user: UserEvent) {
  await user.type(
    screen.getByRole('combobox', { name: PARTICIPANT_TEAM_LABEL }),
    'Mock Syn',
  )
  await user.click(
    await screen.findByRole(
      'option',
      { name: new RegExp(mockActTeam.name) },
      { timeout: 5000 },
    ),
  )
}

beforeEach(() => vi.clearAllMocks())

describe('CreateChallengeDialog', () => {
  it('creates a challenge with the selected participant team', async () => {
    const createRequest = vi.fn()
    server.use(
      http.post(CREATE_CHALLENGE_URL, async ({ request }) => {
        const body = (await request.json()) as object
        createRequest(body)
        return HttpResponse.json({ ...body, id: '55', etag: 'etag' })
      }),
    )
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    screen.getByRole('heading', { name: SELECT_PARTICIPANT_TEAM_TITLE })
    const createButton = screen.getByRole('button', {
      name: CREATE_CHALLENGE_BUTTON_TEXT,
    })
    expect(createButton).toBeDisabled()

    await selectParticipantTeam(user)
    await waitFor(() => expect(createButton).toBeEnabled())
    await user.click(createButton)

    await screen.findByText(`Location: ${getChallengeAreaPath(PROJECT_ID)}`)
    expect(createRequest).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      participantTeamId: mockActTeam.id,
    })
    expect(displayToast).toHaveBeenCalledWith(
      CHALLENGE_CREATED_MESSAGE,
      'success',
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('shows the error and stays open when the challenge cannot be created', async () => {
    const reason = 'The project already has a challenge'
    server.use(
      http.post(CREATE_CHALLENGE_URL, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 409 },
        ),
      ),
    )
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await selectParticipantTeam(user)
    const createButton = screen.getByRole('button', {
      name: CREATE_CHALLENGE_BUTTON_TEXT,
    })
    await waitFor(() => expect(createButton).toBeEnabled())
    await user.click(createButton)

    await screen.findByText(reason)
    screen.getByText(`Location: ${START_PATH}`)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('cannot be cancelled while the challenge is being created', async () => {
    // Held until released, so the dialog is still creating when Escape is pressed
    let releaseCreate: () => void = () => {}
    const createHeld = new Promise<void>(resolve => {
      releaseCreate = resolve
    })
    server.use(
      http.post(CREATE_CHALLENGE_URL, async ({ request }) => {
        const body = (await request.json()) as object
        await createHeld
        return HttpResponse.json({ ...body, id: '55', etag: 'etag' })
      }),
    )
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await selectParticipantTeam(user)
    const createButton = screen.getByRole('button', {
      name: CREATE_CHALLENGE_BUTTON_TEXT,
    })
    await waitFor(() => expect(createButton).toBeEnabled())
    await user.click(createButton)

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled(),
    )
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()

    releaseCreate()

    await screen.findByText(`Location: ${getChallengeAreaPath(PROJECT_ID)}`)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
