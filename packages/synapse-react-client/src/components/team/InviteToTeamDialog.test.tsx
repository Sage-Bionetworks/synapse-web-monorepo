import {
  BECOME_CERTIFIED_BUTTON_TEXT,
  CERTIFICATION_REQUIRED_TITLE,
} from '@/components/entity/actions/CertificationRequiredDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import {
  MOCK_USER_ID_2,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TeamMembershipStatus } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { getAlreadyInvitedText } from '@/synapse-queries/team/useInviteToTeam'
import InviteToTeamDialog, {
  INVALID_INVITEE_TEXT,
  INVITATION_MESSAGE_LABEL,
  INVITATIONS_SENT_TEXT,
  INVITE_USER_TITLE,
  INVITEE_LABEL,
  NO_INVITEES_TEXT,
  SEND_INVITATIONS_TEXT,
} from './InviteToTeamDialog'

vi.mock('@/components/ToastMessage/ToastMessage')

const BACKEND_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPO = `${BACKEND_ORIGIN}/repo/v1`
const TEAM_ID = mockTeamData.id
const INVITEE_ID = String(MOCK_USER_ID_2)
const EMAIL = 'invitee@example.org'
const FIRST_EMAIL = 'first@example.org'

const onClose = vi.fn()
const onCreateInvitation = vi.fn<(body: unknown) => void>()
const onAddMember = vi.fn()

function useInviteHandlers(status: Partial<TeamMembershipStatus> = {}) {
  server.use(
    http.get(
      `${REPO}/team/${TEAM_ID}/member/${INVITEE_ID}/membershipStatus`,
      () =>
        HttpResponse.json({
          teamId: TEAM_ID,
          userId: INVITEE_ID,
          isMember: false,
          hasOpenInvitation: false,
          hasOpenRequest: false,
          canJoin: false,
          membershipApprovalRequired: true,
          hasUnmetAccessRequirement: false,
          canSendEmail: true,
          ...status,
        }),
    ),
    http.post(`${REPO}/membershipInvitation`, async ({ request }) => {
      const body = await request.json()
      onCreateInvitation(body)
      return HttpResponse.json(
        { ...(body as object), id: '1' },
        { status: 201 },
      )
    }),
    http.put(`${REPO}/team/${TEAM_ID}/member/${INVITEE_ID}`, () => {
      onAddMember()
      return new HttpResponse(null, { status: 204 })
    }),
  )
}

function renderDialog({ isCertified = true } = {}) {
  server.use(
    getCurrentUserCertifiedValidatedHandler(BACKEND_ORIGIN, isCertified, false),
  )
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <InviteToTeamDialog team={mockTeamData} open onClose={onClose} />
        ),
      },
    ],
    { initialEntries: [`/Team:${TEAM_ID}`] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

async function addUser(user: UserEvent) {
  await user.type(
    screen.getByRole('combobox', { name: INVITEE_LABEL }),
    'Anoth',
  )
  await user.click(
    await screen.findByRole('option', { name: new RegExp(MOCK_USER_NAME_2) }),
  )
}

function send(user: UserEvent) {
  return user.click(screen.getByRole('button', { name: SEND_INVITATIONS_TEXT }))
}

describe('InviteToTeamDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('invites an email address with the message', async () => {
    useInviteHandlers()
    const user = renderDialog()
    expect(
      screen.getByRole('heading', { name: INVITE_USER_TITLE }),
    ).toBeInTheDocument()

    await user.type(
      screen.getByRole('combobox', { name: INVITEE_LABEL }),
      `${EMAIL}{Enter}`,
    )
    expect(screen.getByText(EMAIL)).toBeInTheDocument()
    await user.type(
      screen.getByRole('textbox', { name: INVITATION_MESSAGE_LABEL }),
      'Welcome',
    )
    await send(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onCreateInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        teamId: TEAM_ID,
        inviteeEmail: EMAIL,
        message: 'Welcome',
      }),
    )
    expect(displayToast).toHaveBeenCalledWith(INVITATIONS_SENT_TEXT, 'success')
  })

  it('invites an email address still in the box when sending', async () => {
    useInviteHandlers()
    const user = renderDialog()

    await user.type(
      screen.getByRole('combobox', { name: INVITEE_LABEL }),
      EMAIL,
    )
    await send(user)

    await waitFor(() =>
      expect(onCreateInvitation).toHaveBeenCalledWith(
        expect.objectContaining({ inviteeEmail: EMAIL }),
      ),
    )
  })

  it('invites a suggested user', async () => {
    useInviteHandlers()
    const user = renderDialog()

    await addUser(user)
    await send(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onCreateInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ teamId: TEAM_ID, inviteeId: INVITEE_ID }),
    )
    expect(onAddMember).not.toHaveBeenCalled()
  })

  it('adds a user who can join without an invitation', async () => {
    useInviteHandlers({ canJoin: true, hasOpenRequest: true })
    const user = renderDialog()

    await addUser(user)
    await send(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onAddMember).toHaveBeenCalledTimes(1)
    expect(onCreateInvitation).not.toHaveBeenCalled()
  })

  it('skips a user who is already a member', async () => {
    useInviteHandlers({ isMember: true })
    const user = renderDialog()

    await addUser(user)
    await send(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onCreateInvitation).not.toHaveBeenCalled()
    expect(onAddMember).not.toHaveBeenCalled()
    expect(displayToast).toHaveBeenCalledWith(INVITATIONS_SENT_TEXT, 'success')
  })

  it('says when a user already has an open invitation, instead of waiting forever', async () => {
    useInviteHandlers({ hasOpenInvitation: true })
    const user = renderDialog()

    await addUser(user)
    await send(user)

    expect(
      await screen.findByText(getAlreadyInvitedText(MOCK_USER_NAME_2)),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: SEND_INVITATIONS_TEXT }),
    ).toBeEnabled()
    expect(onCreateInvitation).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps only the invitees not yet invited when an invitation fails', async () => {
    useInviteHandlers()
    server.use(
      http.post(`${REPO}/membershipInvitation`, async ({ request }) => {
        const body = await request.json()
        onCreateInvitation(body)
        const isFailingEmail =
          typeof body === 'object' &&
          body !== null &&
          'inviteeEmail' in body &&
          body.inviteeEmail === EMAIL
        return isFailingEmail
          ? HttpResponse.json(
              { reason: 'Invitation rejected' },
              { status: 400 },
            )
          : HttpResponse.json({ id: '1', teamId: TEAM_ID }, { status: 201 })
      }),
    )
    const user = renderDialog()
    const invitee = screen.getByRole('combobox', { name: INVITEE_LABEL })

    await addUser(user)
    await user.type(invitee, `${FIRST_EMAIL}{Enter}`)
    await user.type(invitee, `${EMAIL}{Enter}`)
    await send(user)

    expect(await screen.findByText('Invitation rejected')).toBeInTheDocument()
    expect(screen.queryByText(FIRST_EMAIL)).not.toBeInTheDocument()
    expect(screen.getByText(EMAIL)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: new RegExp(MOCK_USER_NAME_2) }),
    ).toBeInTheDocument()
    expect(onCreateInvitation).toHaveBeenCalledTimes(2)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('invites an email address typed twice once', async () => {
    useInviteHandlers()
    const user = renderDialog()
    const invitee = screen.getByRole('combobox', { name: INVITEE_LABEL })

    await user.type(invitee, `${EMAIL}{Enter}`)
    await user.type(invitee, EMAIL)
    await send(user)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onCreateInvitation).toHaveBeenCalledTimes(1)
  })

  it('rejects text that is neither a suggested user nor an email address', async () => {
    useInviteHandlers()
    const user = renderDialog()

    await user.type(
      screen.getByRole('combobox', { name: INVITEE_LABEL }),
      'not an email{Enter}',
    )
    expect(await screen.findByText(INVALID_INVITEE_TEXT)).toBeInTheDocument()

    await send(user)
    expect(screen.getByText(INVALID_INVITEE_TEXT)).toBeInTheDocument()
    expect(onCreateInvitation).not.toHaveBeenCalled()
  })

  it('asks for at least one invitee', async () => {
    useInviteHandlers()
    const user = renderDialog()

    await send(user)

    expect(await screen.findByText(NO_INVITEES_TEXT)).toBeInTheDocument()
    expect(onCreateInvitation).not.toHaveBeenCalled()
  })

  it('asks an uncertified inviter to get certified before inviting an email address', async () => {
    useInviteHandlers()
    const user = renderDialog({ isCertified: false })

    await user.type(
      screen.getByRole('combobox', { name: INVITEE_LABEL }),
      `${EMAIL}{Enter}`,
    )

    const prompt = await screen.findByRole('dialog', {
      name: CERTIFICATION_REQUIRED_TITLE,
    })
    expect(
      within(prompt).getByRole('button', {
        name: BECOME_CERTIFIED_BUTTON_TEXT,
      }),
    ).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
    expect(onCreateInvitation).not.toHaveBeenCalled()
  })

  it('removes an invitee', async () => {
    useInviteHandlers()
    const user = renderDialog()
    await user.type(
      screen.getByRole('combobox', { name: INVITEE_LABEL }),
      `${EMAIL}{Enter}`,
    )

    await user.click(
      within(screen.getByRole('button', { name: EMAIL })).getByTestId(
        'CancelIcon',
      ),
    )

    expect(screen.queryByText(EMAIL)).not.toBeInTheDocument()
  })
})
