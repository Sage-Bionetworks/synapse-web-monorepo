import { EDIT_CHALLENGE_TEAM_CONFIRM_TEXT } from '@/components/entity/actions/challenge/EditChallengeTeamDialog'
import {
  PARTICIPANT_TEAM_LABEL,
  SELECT_PARTICIPANT_TEAM_TITLE,
} from '@/components/entity/actions/challenge/SelectParticipantTeamDialog'
import * as UserOrTeamBadgeModule from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { MOCK_CHALLENGE_ID } from '@/mocks/challenge/mockChallenge'
import {
  getChallengeHandler,
  getNoChallengeHandler,
} from '@/mocks/msw/handlers/challengeHandlers'
import { server } from '@/mocks/msw/server'
import {
  MOCK_CHALLENGE_PARTICIPANT_TEAM_ID,
  mockActTeam,
} from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import ChallengePanel, {
  CHALLENGE_ID_LABEL,
  CHALLENGE_NAME_LABEL,
  CHALLENGE_PANEL_TITLE,
  EDIT_TEAM_TEXT,
  REGISTERED_TEAM_TEXT,
  TEAM_LABEL,
} from './ChallengePanel'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const UPDATE_CHALLENGE_URL = `${REPO_ORIGIN}/repo/v1/challenge/:challengeId`
const PROJECT_ID = 'syn40'
const PROJECT_NAME = 'My challenge project'

// The team search's options are badges of the teams' headers
vi.spyOn(UserOrTeamBadgeModule, 'default').mockImplementation(props => (
  <span>{props.userGroupHeader?.userName ?? `Team ${props.principalId}`}</span>
))

function renderPanel(canEditProject = true) {
  render(
    <ChallengePanel
      projectId={PROJECT_ID}
      projectName={PROJECT_NAME}
      canEditProject={canEditProject}
    />,
    { wrapper: createWrapper() },
  )
}

/** The value the panel shows for the property `name` */
function getPropertyValue(name: string) {
  const term = screen.getByText(name, { selector: 'dt' })
  return term.nextElementSibling as HTMLElement
}

/** Opens Edit Team: the dialog and its OK button */
async function openEditTeam(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: EDIT_TEAM_TEXT }))
  const dialog = screen.getByRole('dialog', {
    name: SELECT_PARTICIPANT_TEAM_TITLE,
  })
  const okButton = within(dialog).getByRole('button', {
    name: EDIT_CHALLENGE_TEAM_CONFIRM_TEXT,
  })
  return { dialog, okButton }
}

async function pickTeam(user: UserEvent, dialog: HTMLElement) {
  await user.type(
    within(dialog).getByRole('combobox', { name: PARTICIPANT_TEAM_LABEL }),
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

describe('ChallengePanel', () => {
  it("shows the project's challenge, named after the project, and its participant team", async () => {
    server.use(getChallengeHandler(REPO_ORIGIN))
    renderPanel()

    const panel = await screen.findByRole('region', {
      name: CHALLENGE_PANEL_TITLE,
    })
    expect(
      within(panel).getByRole('heading', { name: CHALLENGE_PANEL_TITLE }),
    ).toBeVisible()
    expect(getPropertyValue(CHALLENGE_NAME_LABEL)).toHaveTextContent(
      PROJECT_NAME,
    )
    expect(getPropertyValue(CHALLENGE_ID_LABEL)).toHaveTextContent(
      MOCK_CHALLENGE_ID,
    )
    const team = getPropertyValue(TEAM_LABEL)
    expect(team).toHaveTextContent(REGISTERED_TEAM_TEXT)
    expect(
      within(team).getByText(`Team ${MOCK_CHALLENGE_PARTICIPANT_TEAM_ID}`),
    ).toBeVisible()
    expect(
      within(team).getByRole('button', { name: EDIT_TEAM_TEXT }),
    ).toBeVisible()
  })

  it('does not offer to edit the team to a user who cannot edit the project', async () => {
    server.use(getChallengeHandler(REPO_ORIGIN))
    renderPanel(false)

    await screen.findByRole('region', { name: CHALLENGE_PANEL_TITLE })
    expect(
      screen.queryByRole('button', { name: EDIT_TEAM_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('shows nothing when the project has no challenge', async () => {
    server.use(getNoChallengeHandler(REPO_ORIGIN))
    const { container } = render(
      <ChallengePanel
        projectId={PROJECT_ID}
        projectName={PROJECT_NAME}
        canEditProject
      />,
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('shows why the challenge could not be loaded', async () => {
    const reason = 'The server is down'
    server.use(
      http.get(`${REPO_ORIGIN}/repo/v1/entity/:id/challenge`, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 500 },
        ),
      ),
    )
    renderPanel()

    expect(await screen.findByText(reason)).toBeVisible()
  })

  it("replaces the challenge's participant team with the team picked in Edit Team", async () => {
    const updateRequest = vi.fn()
    server.use(
      getChallengeHandler(REPO_ORIGIN),
      http.put(UPDATE_CHALLENGE_URL, async ({ params, request }) => {
        const body = (await request.json()) as object
        updateRequest(params.challengeId, body)
        return HttpResponse.json(body)
      }),
    )
    const user = userEvent.setup()
    renderPanel()

    const { dialog, okButton } = await openEditTeam(user)
    expect(okButton).toBeDisabled()
    await pickTeam(user, dialog)
    await waitFor(() => expect(okButton).toBeEnabled())
    await user.click(okButton)

    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(updateRequest).toHaveBeenCalledWith(
      MOCK_CHALLENGE_ID,
      expect.objectContaining({
        id: MOCK_CHALLENGE_ID,
        projectId: PROJECT_ID,
        participantTeamId: mockActTeam.id,
      }),
    )
    expect(await screen.findByText(`Team ${mockActTeam.id}`)).toBeVisible()
  })

  it('keeps Edit Team open with the reason when the team cannot be replaced, and starts it afresh when reopened', async () => {
    const reason = 'You lack UPDATE access to the project'
    server.use(
      getChallengeHandler(REPO_ORIGIN),
      http.put(UPDATE_CHALLENGE_URL, () =>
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
    renderPanel()

    const first = await openEditTeam(user)
    await pickTeam(user, first.dialog)
    await waitFor(() => expect(first.okButton).toBeEnabled())
    await user.click(first.okButton)

    expect(await within(first.dialog).findByText(reason)).toBeInTheDocument()
    expect(
      screen.getByRole('dialog', { name: SELECT_PARTICIPANT_TEAM_TITLE }),
    ).toBe(first.dialog)
    expect(
      screen.getByText(`Team ${MOCK_CHALLENGE_PARTICIPANT_TEAM_ID}`),
    ).toBeInTheDocument()

    await user.click(
      within(first.dialog).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(first.dialog).not.toBeInTheDocument())

    const reopened = await openEditTeam(user)
    expect(reopened.okButton).toBeDisabled()
    expect(within(reopened.dialog).queryByText(reason)).not.toBeInTheDocument()
  })
})
