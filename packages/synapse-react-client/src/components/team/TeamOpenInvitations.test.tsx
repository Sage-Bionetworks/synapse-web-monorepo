import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { MembershipInvitation } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { range } from 'lodash-es'
import TeamOpenInvitations, {
  CANCEL_INVITATION_TEXT,
  INVITATION_REMOVED_TEXT,
  INVITATION_RESENT_TEXT,
  MORE_INVITATIONS_TEXT,
  PENDING_INVITATIONS_TITLE,
  RESEND_INVITATION_TEXT,
} from './TeamOpenInvitations'

vi.mock('@/components/ToastMessage/ToastMessage')

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const failWith403 = () =>
  HttpResponse.json({ reason: 'Not allowed' }, { status: 403 })
const TEAM_ID = '9001'
const INVITEE_ID = String(MOCK_USER_ID)
const INVITEE_EMAIL = 'invitee@example.com'

const onCreateInvitation = vi.fn()
const onDeleteInvitation = vi.fn()
let openInvitations: MembershipInvitation[]

function useInvitationHandlers() {
  server.use(
    http.get(`${REPO}/team/:id/openInvitation`, ({ request }) => {
      const params = new URL(request.url).searchParams
      const offset = Number(params.get('offset') ?? 0)
      const limit = Number(params.get('limit') ?? 10)
      return HttpResponse.json({
        results: openInvitations.slice(offset, offset + limit),
        totalNumberOfResults: openInvitations.length,
      })
    }),
    http.post(`${REPO}/membershipInvitation`, async ({ request }) => {
      const body = (await request.json()) as MembershipInvitation
      onCreateInvitation(body)
      const created = { ...body, id: 'resent' }
      openInvitations = [...openInvitations, created]
      return HttpResponse.json(created, { status: 201 })
    }),
    http.delete(`${REPO}/membershipInvitation/:id`, ({ params }) => {
      onDeleteInvitation(params.id)
      openInvitations = openInvitations.filter(
        invitation => invitation.id !== params.id,
      )
      return new HttpResponse(null, { status: 200 })
    }),
  )
}

function renderInvitations() {
  render(<TeamOpenInvitations teamId={TEAM_ID} />, {
    wrapper: createWrapper(),
  })
  return userEvent.setup()
}

async function getRow(message: string) {
  return (await screen.findByText(message)).parentElement!
}

describe('TeamOpenInvitations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openInvitations = [
      {
        id: '1',
        teamId: TEAM_ID,
        inviteeEmail: INVITEE_EMAIL,
        message: 'Email invite',
        createdOn: '2026-01-02T03:04:05.000Z',
        createdBy: '1',
      },
      {
        id: '2',
        teamId: TEAM_ID,
        inviteeId: INVITEE_ID,
        message: 'User invite',
        createdOn: '2026-01-02T03:04:05.000Z',
        createdBy: '1',
      },
    ]
    useInvitationHandlers()
  })

  it('renders nothing when the team has no open invitations', async () => {
    openInvitations = []
    const { container } = render(<TeamOpenInvitations teamId={TEAM_ID} />, {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('lists user invitees before email invitees', async () => {
    renderInvitations()
    await screen.findByRole('heading', { name: PENDING_INVITATIONS_TITLE })
    const userRow = await getRow('User invite')
    const emailRow = await getRow('Email invite')
    expect(within(emailRow).getByText(INVITEE_EMAIL)).toBeInTheDocument()
    expect(
      userRow.compareDocumentPosition(emailRow) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: MORE_INVITATIONS_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('resends an invitation as a new one without its server fields, then deletes the old one', async () => {
    const user = renderInvitations()
    const row = await getRow('Email invite')
    await user.click(
      within(row).getByRole('button', { name: RESEND_INVITATION_TEXT }),
    )
    await waitFor(() => expect(onDeleteInvitation).toHaveBeenCalledWith('1'))
    const [resentInvitation] = onCreateInvitation.mock.lastCall as [
      MembershipInvitation,
    ]
    expect(resentInvitation.id).toBeUndefined()
    expect(resentInvitation.createdOn).toBeUndefined()
    expect(onCreateInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        teamId: TEAM_ID,
        inviteeEmail: INVITEE_EMAIL,
        message: 'Email invite',
      }),
    )
    expect(displayToast).toHaveBeenCalledWith(INVITATION_RESENT_TEXT, 'success')
  })

  it('cancels an invitation, then refreshes the list', async () => {
    const user = renderInvitations()
    const row = await getRow('User invite')
    await user.click(
      within(row).getByRole('button', { name: CANCEL_INVITATION_TEXT }),
    )
    await waitFor(() => expect(onDeleteInvitation).toHaveBeenCalledWith('2'))
    expect(onCreateInvitation).not.toHaveBeenCalled()
    expect(displayToast).toHaveBeenCalledWith(
      INVITATION_REMOVED_TEXT,
      'success',
    )
    await waitFor(() =>
      expect(screen.queryByText('User invite')).not.toBeInTheDocument(),
    )
  })

  it('loads the next page with More while a page is full', async () => {
    openInvitations = range(11).map(index => ({
      id: String(index),
      teamId: TEAM_ID,
      inviteeEmail: `invitee${index}@example.com`,
      message: `Invite ${index}`,
    }))
    const user = renderInvitations()
    await screen.findByText('Invite 9')
    expect(screen.queryByText('Invite 10')).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: MORE_INVITATIONS_TEXT }),
    )
    expect(await screen.findByText('Invite 10')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: MORE_INVITATIONS_TEXT }),
      ).not.toBeInTheDocument(),
    )
  })

  it.each([
    [
      RESEND_INVITATION_TEXT,
      http.post(`${REPO}/membershipInvitation`, failWith403),
    ],
    [
      CANCEL_INVITATION_TEXT,
      http.delete(`${REPO}/membershipInvitation/:id`, failWith403),
    ],
  ])(
    'shows why "%s" failed and keeps the invitation',
    async (buttonText, failingHandler) => {
      server.use(failingHandler)
      const user = renderInvitations()
      const row = await getRow('User invite')
      await user.click(within(row).getByRole('button', { name: buttonText }))
      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith('Not allowed', 'danger'),
      )
      expect(onDeleteInvitation).not.toHaveBeenCalled()
      expect(screen.getByText('User invite')).toBeInTheDocument()
    },
  )
})
