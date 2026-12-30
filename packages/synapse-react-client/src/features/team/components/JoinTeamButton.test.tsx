import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { mockSelfSignAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { storeRedirectURLForOneSageLoginAndGotoURL } from '@/utils/AppUtils/AppUtils'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  AccessRequirement,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { ACCEPT_TEAM_INVITATION_ERROR_MESSAGE } from '../invitation/utils/constants'
import JoinTeamButton, {
  ANONYMOUS_JOIN_TEXT,
  ANONYMOUS_JOIN_TITLE,
  JOIN_TEXT,
  REQUEST_MESSAGE_PLACEHOLDER,
  REQUEST_SENT_TEXT,
  REQUEST_SENT_TOAST_TEXT,
  REQUEST_TO_JOIN_TEXT,
  SEND_REQUEST_TEXT,
  UNKNOWN_STATE_TEXT,
} from './JoinTeamButton'

vi.mock('@/components/ToastMessage/ToastMessage')
vi.mock(import('@/utils/AppUtils/AppUtils'), async importOriginal => ({
  ...(await importOriginal()),
  storeRedirectURLForOneSageLoginAndGotoURL: vi.fn(),
}))
// The requirements' own steps have their own tests; this shows only the dialog's actions
vi.mock('@/components/AccessRequirementList/AccessRequirementList', () => ({
  default: ({
    dialogTitle,
    customDialogActions,
  }: {
    dialogTitle: string
    customDialogActions: React.ReactNode
  }) => (
    <dialog open aria-label={dialogTitle}>
      {customDialogActions}
    </dialog>
  ),
}))

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TEAM_ID = String(MOCK_TEAM_ID)
const USER_ID = String(MOCK_USER_ID)

const BASE_STATUS: TeamMembershipStatus = {
  teamId: TEAM_ID,
  userId: USER_ID,
  isMember: false,
  hasOpenInvitation: false,
  hasOpenRequest: false,
  canJoin: false,
  membershipApprovalRequired: false,
  hasUnmetAccessRequirement: false,
  canSendEmail: false,
}

let membershipStatus: TeamMembershipStatus
let isRequirementApproved: boolean
const onAddMember = vi.fn()
const onCreateRequest = vi.fn()

function useHandlers(accessRequirements: AccessRequirement[] = []) {
  server.use(
    http.get(`${REPO}/team/:teamId/member/:memberId/membershipStatus`, () =>
      HttpResponse.json(membershipStatus),
    ),
    http.get(`${REPO}/team/:teamId/accessRequirement`, () => {
      onRequirementsRequest()
      return HttpResponse.json({
        results: accessRequirements,
        totalNumberOfResults: accessRequirements.length,
      })
    }),
    http.get(`${REPO}/accessRequirement/:id/status`, ({ params }) =>
      HttpResponse.json({
        concreteType:
          'org.sagebionetworks.repo.model.dataaccess.BasicAccessRequirementStatus',
        accessRequirementId: params.id,
        isApproved: isRequirementApproved,
      }),
    ),
    http.put(`${REPO}/team/:teamId/member/:memberId`, ({ params }) => {
      onAddMember(params.teamId, params.memberId)
      membershipStatus = { ...membershipStatus, isMember: true }
      return new HttpResponse(null, { status: 200 })
    }),
    http.post(`${REPO}/membershipRequest`, async ({ request }) => {
      const body = await request.json()
      onCreateRequest(body)
      membershipStatus = { ...membershipStatus, hasOpenRequest: true }
      return HttpResponse.json({ ...(body as object), id: '1' })
    }),
  )
}

const onRequirementsRequest = vi.fn()

const onJoined = vi.fn()
const onPendingChange = vi.fn()

function renderButton(isAuthenticated = true) {
  return render(
    <JoinTeamButton
      teamId={TEAM_ID}
      onJoined={onJoined}
      onPendingChange={onPendingChange}
    />,
    {
      wrapper: createWrapper(
        isAuthenticated
          ? {}
          : { accessToken: undefined, isAuthenticated: false },
      ),
    },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  membershipStatus = { ...BASE_STATUS, canJoin: true }
  isRequirementApproved = false
  useHandlers()
})

/** The Join button, once the user's status and the team's requirements have loaded */
async function findEnabledJoinButton() {
  await waitFor(() =>
    expect(screen.getByRole('button', { name: JOIN_TEXT })).toBeEnabled(),
  )
  return screen.getByRole('button', { name: JOIN_TEXT })
}

describe('JoinTeamButton', () => {
  it('asks a signed-out user to sign in, then goes to OneSage', async () => {
    const user = userEvent.setup()
    renderButton(false)

    await user.click(screen.getByRole('button', { name: JOIN_TEXT }))
    const dialog = await screen.findByRole('dialog', {
      name: ANONYMOUS_JOIN_TITLE,
    })
    expect(within(dialog).getByText(ANONYMOUS_JOIN_TEXT)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'OK' }))

    expect(storeRedirectURLForOneSageLoginAndGotoURL).toHaveBeenCalled()
    expect(onAddMember).not.toHaveBeenCalled()
  })

  it('joins a team the user can join, loading its requirements only on click', async () => {
    const user = userEvent.setup()
    renderButton()

    const joinButton = await findEnabledJoinButton()
    expect(onRequirementsRequest).not.toHaveBeenCalled()
    await user.click(joinButton)

    await waitFor(() =>
      expect(onAddMember).toHaveBeenCalledWith(TEAM_ID, USER_ID),
    )
    expect(onRequirementsRequest).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(onJoined).toHaveBeenCalledWith(
        expect.objectContaining({ isMember: true }),
      ),
    )
  })

  it('reports that joining is pending while it runs', async () => {
    const user = userEvent.setup()
    const onPendingChange = vi.fn()
    server.use(
      http.put(`${REPO}/team/:teamId/member/:memberId`, () =>
        delay('infinite'),
      ),
    )
    render(
      <JoinTeamButton teamId={TEAM_ID} onPendingChange={onPendingChange} />,
      { wrapper: createWrapper() },
    )

    await user.click(await findEnabledJoinButton())

    await waitFor(() => expect(onPendingChange).toHaveBeenCalledWith(true))
    expect(onPendingChange).not.toHaveBeenCalledWith(false)
  })

  it('shows an error toast and ends pending when joining fails', async () => {
    const user = userEvent.setup()
    server.use(
      http.put(`${REPO}/team/:teamId/member/:memberId`, () =>
        HttpResponse.json({ reason: 'Join failed' }, { status: 400 }),
      ),
    )
    renderButton()

    await user.click(await findEnabledJoinButton())

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith('Join failed', 'danger', {
        title: ACCEPT_TEAM_INVITATION_ERROR_MESSAGE,
      }),
    )
    await waitFor(() => expect(onPendingChange).toHaveBeenLastCalledWith(false))
    expect(onPendingChange).toHaveBeenCalledWith(true)
    expect(onJoined).not.toHaveBeenCalled()
  })

  it('shows an error and does not join when the team requirements fail to load', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(`${REPO}/team/:teamId/accessRequirement`, () =>
        HttpResponse.json({ reason: 'Requirements failed' }, { status: 500 }),
      ),
    )
    renderButton()

    await user.click(await findEnabledJoinButton())

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(
        'Requirements failed',
        'danger',
        { title: ACCEPT_TEAM_INVITATION_ERROR_MESSAGE },
      ),
    )
    expect(onAddMember).not.toHaveBeenCalled()
    expect(onCreateRequest).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps Join disabled while a team access requirement is unmet', async () => {
    const user = userEvent.setup()
    membershipStatus = {
      ...BASE_STATUS,
      hasUnmetAccessRequirement: true,
    }
    useHandlers([mockSelfSignAccessRequirement])
    renderButton()

    await user.click(await findEnabledJoinButton())
    const dialog = await screen.findByRole('dialog', { name: JOIN_TEXT })
    const confirm = within(dialog).getByRole('button', { name: JOIN_TEXT })
    await waitFor(() => expect(confirm).toBeDisabled())
    expect(onAddMember).not.toHaveBeenCalled()
  })

  it('joins from the requirements dialog once they are met', async () => {
    const user = userEvent.setup()
    membershipStatus = { ...BASE_STATUS, hasUnmetAccessRequirement: true }
    isRequirementApproved = true
    useHandlers([mockSelfSignAccessRequirement])
    renderButton()

    await user.click(await findEnabledJoinButton())
    const dialog = await screen.findByRole('dialog', { name: JOIN_TEXT })
    // The user met the requirements, so the server now lets them join
    membershipStatus = { ...BASE_STATUS, canJoin: true }
    const confirm = within(dialog).getByRole('button', { name: JOIN_TEXT })
    await waitFor(() => expect(confirm).toBeEnabled())
    await user.click(confirm)

    await waitFor(() =>
      expect(onAddMember).toHaveBeenCalledWith(TEAM_ID, USER_ID),
    )
  })

  it('sends a request through the requirements dialog once they are met', async () => {
    const user = userEvent.setup()
    membershipStatus = {
      ...BASE_STATUS,
      membershipApprovalRequired: true,
      hasUnmetAccessRequirement: true,
    }
    isRequirementApproved = true
    useHandlers([mockSelfSignAccessRequirement])
    renderButton()

    await user.click(
      await screen.findByRole('button', { name: REQUEST_TO_JOIN_TEXT }),
    )
    await user.click(screen.getByRole('button', { name: SEND_REQUEST_TEXT }))
    const dialog = await screen.findByRole('dialog', { name: JOIN_TEXT })
    const confirm = within(dialog).getByRole('button', {
      name: SEND_REQUEST_TEXT,
    })
    await waitFor(() => expect(confirm).toBeEnabled())
    await user.click(confirm)

    await waitFor(() =>
      expect(onCreateRequest).toHaveBeenCalledWith(
        expect.objectContaining({ teamId: TEAM_ID, userId: USER_ID }),
      ),
    )
    expect(onAddMember).not.toHaveBeenCalled()
  })

  it('closes the requirements dialog on Cancel without joining', async () => {
    const user = userEvent.setup()
    membershipStatus = { ...BASE_STATUS, hasUnmetAccessRequirement: true }
    isRequirementApproved = true
    useHandlers([mockSelfSignAccessRequirement])
    renderButton()

    await user.click(await findEnabledJoinButton())
    const dialog = await screen.findByRole('dialog', { name: JOIN_TEXT })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: JOIN_TEXT }),
      ).not.toBeInTheDocument(),
    )
    expect(onAddMember).not.toHaveBeenCalled()
    expect(onCreateRequest).not.toHaveBeenCalled()
  })

  it('shows why the membership status could not be loaded', async () => {
    server.use(
      http.get(`${REPO}/team/:teamId/member/:memberId/membershipStatus`, () =>
        HttpResponse.json({ reason: 'Status unavailable' }, { status: 500 }),
      ),
    )
    renderButton()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Status unavailable',
    )
  })

  it('sends a membership request with a message', async () => {
    const user = userEvent.setup()
    membershipStatus = { ...BASE_STATUS, membershipApprovalRequired: true }
    renderButton()

    await user.click(
      await screen.findByRole('button', { name: REQUEST_TO_JOIN_TEXT }),
    )
    await user.type(
      screen.getByRole('textbox', { name: REQUEST_MESSAGE_PLACEHOLDER }),
      'Let me in',
    )
    await user.click(screen.getByRole('button', { name: SEND_REQUEST_TEXT }))

    await waitFor(() =>
      expect(onCreateRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          teamId: TEAM_ID,
          userId: USER_ID,
          message: 'Let me in',
        }),
      ),
    )
    expect(onAddMember).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(
        REQUEST_SENT_TOAST_TEXT,
        'success',
      ),
    )
    expect(await screen.findByText(REQUEST_SENT_TEXT)).toBeInTheDocument()
  })

  it('shows that a request was sent', async () => {
    membershipStatus = { ...BASE_STATUS, hasOpenRequest: true }
    renderButton()

    expect(await screen.findByText(REQUEST_SENT_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows nothing to a member', async () => {
    membershipStatus = { ...BASE_STATUS, isMember: true, canJoin: true }
    renderButton()

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: JOIN_TEXT }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.queryByText(REQUEST_SENT_TEXT)).not.toBeInTheDocument()
  })

  it('reports a state it cannot handle', async () => {
    membershipStatus = { ...BASE_STATUS }
    renderButton()

    expect(await screen.findByText(UNKNOWN_STATE_TEXT)).toBeInTheDocument()
  })
})
