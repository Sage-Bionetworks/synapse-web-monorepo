import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import RegisterChallengeTeamDialog, {
  CREATE_NEW_TEAM_LINK_TEXT,
  CREATE_TEAM_PATH,
  NO_TEAMS_FOUND_TEXT,
  RECRUITMENT_MESSAGE_LABEL,
  REGISTER_BUTTON_TEXT,
  REGISTER_SELECT_TEAM_LABEL,
  REGISTER_TEAM_TITLE,
  TEAM_REGISTERED_MESSAGE,
} from './RegisterChallengeTeamDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const CHALLENGE_ID = '1234'
const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function renderDialog() {
  const onClose = vi.fn()
  const onRegistered = vi.fn()
  render(
    <RegisterChallengeTeamDialog
      open
      onClose={onClose}
      challengeId={CHALLENGE_ID}
      onRegistered={onRegistered}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onRegistered }
}

beforeEach(() => vi.clearAllMocks())

describe('RegisterChallengeTeamDialog', () => {
  it('registers the first team the user may register, with the recruitment message', async () => {
    const registerRequest = vi.fn()
    server.use(
      http.post(
        `${REPO}/repo/v1/challenge/:challengeId/challengeTeam`,
        async ({ request }) => {
          const body = (await request.json()) as object
          registerRequest(body)
          return HttpResponse.json({ ...body, id: '3', etag: 'etag' })
        },
      ),
    )
    const user = userEvent.setup()
    const { onClose, onRegistered } = renderDialog()

    screen.getByRole('heading', { name: REGISTER_TEAM_TITLE })
    const teamSelect = await screen.findByRole('combobox', {
      name: REGISTER_SELECT_TEAM_LABEL,
    })
    expect(teamSelect).toHaveTextContent(mockTeamData.name)
    await user.type(
      screen.getByRole('textbox', { name: RECRUITMENT_MESSAGE_LABEL }),
      'Looking for modelers',
    )
    await user.click(screen.getByRole('button', { name: REGISTER_BUTTON_TEXT }))

    await waitFor(() => expect(onRegistered).toHaveBeenCalled())
    expect(registerRequest).toHaveBeenCalledWith({
      challengeId: CHALLENGE_ID,
      teamId: mockTeamData.id,
      message: 'Looking for modelers',
    })
    expect(displayToast).toHaveBeenCalledWith(TEAM_REGISTERED_MESSAGE, 'info')
    expect(onClose).toHaveBeenCalled()
  })

  it('shows the error and stays open when the team cannot be registered', async () => {
    const reason = 'You are not an administrator of this team'
    server.use(
      http.post(`${REPO}/repo/v1/challenge/:challengeId/challengeTeam`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    const { onClose, onRegistered } = renderDialog()

    await screen.findByRole('combobox', { name: REGISTER_SELECT_TEAM_LABEL })
    await user.click(screen.getByRole('button', { name: REGISTER_BUTTON_TEXT }))

    await screen.findByText(reason)
    expect(onRegistered).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(displayToast).not.toHaveBeenCalled()
  })

  it("links to the user's own teams to create a team", () => {
    renderDialog()
    expect(
      screen.getByRole('link', { name: CREATE_NEW_TEAM_LINK_TEXT }),
    ).toHaveAttribute('href', CREATE_TEAM_PATH)
  })

  it('says so when the user has no team to register', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/challenge/:challengeId/registratableTeam`, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
    )
    renderDialog()

    await screen.findByText(NO_TEAMS_FOUND_TEXT)
    expect(
      screen.getByRole('button', { name: REGISTER_BUTTON_TEXT }),
    ).toBeDisabled()
  })
})
