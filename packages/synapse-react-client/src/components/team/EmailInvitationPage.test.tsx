import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import { MOCK_ANONYMOUS_PRINCIPAL_ID } from '@/mocks/realm/mockRealmPrincipal'
import { MOCK_TEAM_ID, mockTeamData } from '@/mocks/team/mockTeam'
import {
  MOCK_USER_ID_2,
  mockUserProfileData,
  mockUserProfileData2,
} from '@/mocks/user/mock_user_profile'
import { JOINED_TEAM_TEXT } from '@/synapse-queries/team/useAcceptEmailInvitation'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { USER_PROFILE } from '@/utils/APIConstants'
import { storeRedirectURLForOneSageLoginAndGotoURL } from '@/utils/AppUtils/AppUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import {
  MembershipInvitation,
  MembershipInvtnSignedTokenConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import type { UserProfile } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { createMemoryRouter, DataRouter, RouterProvider } from 'react-router'
import EmailInvitationPage, {
  getInvitationTitle,
  INVALID_INVITATION_TEXT,
  REGISTER_TEXT,
  SIGN_IN_TEXT,
} from './EmailInvitationPage'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
vi.mock(import('@/utils/AppUtils/AppUtils'), async importOriginal => ({
  ...(await importOriginal()),
  storeRedirectURLForOneSageLoginAndGotoURL: vi.fn(),
}))

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const INVITATION_ID = '77'
const INVITEE_EMAIL = 'invitee@example.com'
const INVITATION_URL = `${REPO}/repo/v1/membershipInvitation/:id`

const signedTokenObject = {
  concreteType:
    MembershipInvtnSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_MembershipInvtnSignedToken,
  hmac: 'hmac',
  membershipInvitationId: INVITATION_ID,
}
const SIGNED_TOKEN = encodeSignedToken(signedTokenObject)
const emailInvitation: MembershipInvitation = {
  id: INVITATION_ID,
  teamId: String(MOCK_TEAM_ID),
  inviteeEmail: INVITEE_EMAIL,
  message: 'Please join us',
  createdBy: String(MOCK_USER_ID_2),
}

let router: DataRouter

function renderPage(
  signedToken = SIGNED_TOKEN,
  {
    signedIn = true,
    cachedCurrentUserProfile,
  }: { signedIn?: boolean; cachedCurrentUserProfile?: UserProfile } = {},
) {
  router = createMemoryRouter(
    [
      {
        path: '/EmailInvitation:x',
        element: <EmailInvitationPage signedToken={signedToken} />,
      },
      { path: '*', element: <div>Another page</div> },
    ],
    { initialEntries: ['/EmailInvitation:x'] },
  )
  // A signed-out visitor still holds the anonymous user's access token
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    signedIn ? undefined : { isAuthenticated: false },
  )
  if (cachedCurrentUserProfile) {
    queryClient.setQueryData(
      MOCK_CONTEXT_VALUE.keyFactory.getCurrentUserProfileQueryKey(),
      cachedCurrentUserProfile,
    )
  }
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
}

async function expectReplacedWith(path: string) {
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
  expect(router.state.historyAction).toBe('REPLACE')
}

function useInvitation(invitation: MembershipInvitation) {
  const bodies: unknown[] = []
  server.use(
    http.post(INVITATION_URL, async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json(invitation)
    }),
  )
  return bodies
}

describe('EmailInvitationPage', () => {
  beforeEach(() => {
    vi.mocked(displayToast).mockClear()
    vi.mocked(storeRedirectURLForOneSageLoginAndGotoURL).mockClear()
  })

  it('shows an error for a token that does not decode', async () => {
    renderPage('not-hex')
    expect(await screen.findByText(INVALID_INVITATION_TEXT)).toBeInTheDocument()
  })

  it('shows why the invitation could not be read', async () => {
    server.use(
      http.post(INVITATION_URL, () =>
        HttpResponse.json({ reason: 'Invitation expired' }, { status: 403 }),
      ),
    )
    renderPage()
    expect(await screen.findByText(/Invitation expired/)).toBeInTheDocument()
  })

  it('shows a signed-out user the invitation and asks them to register or sign in', async () => {
    const bodies = useInvitation(emailInvitation)
    renderPage(SIGNED_TOKEN, { signedIn: false })

    expect(
      await screen.findByRole('heading', {
        name: getInvitationTitle(
          mockTeamData.name,
          getPrincipalDisplayName(
            {
              ...mockUserProfileData2,
              userName: mockUserProfileData2.userName!,
            },
            { showFullName: true },
          ),
        ),
      }),
    ).toBeInTheDocument()
    expect(bodies).toEqual([signedTokenObject])
    expect(screen.getByText('Please join us')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: REGISTER_TEXT })).toHaveAttribute(
      'href',
      `/RegisterAccount:membershipInvtnSignedToken=${SIGNED_TOKEN}&email=${encodeURIComponent(INVITEE_EMAIL)}`,
    )

    await userEvent.click(screen.getByRole('button', { name: SIGN_IN_TEXT }))
    expect(storeRedirectURLForOneSageLoginAndGotoURL).toHaveBeenCalledOnce()
  })

  it("doesn't accept the invitation for the anonymous user whose profile is cached", async () => {
    const bodies = useInvitation(emailInvitation)
    const acceptRequests: string[] = []
    const onRequestStart = ({ request }: { request: Request }) => {
      const { pathname } = new URL(request.url)
      if (
        pathname.endsWith('/inviteeVerificationSignedToken') ||
        pathname.includes('/member/')
      ) {
        acceptRequests.push(request.url)
      }
    }
    server.events.on('request:start', onRequestStart)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
    })
    renderPage(SIGNED_TOKEN, {
      signedIn: false,
      cachedCurrentUserProfile: {
        ...mockUserProfileData,
        ownerId: String(MOCK_ANONYMOUS_PRINCIPAL_ID),
      },
    })

    expect(
      await screen.findByRole('link', { name: REGISTER_TEXT }),
    ).toBeVisible()
    expect(bodies).toEqual([signedTokenObject])
    expect(acceptRequests).toEqual([])
  })

  it('titles an invitation without a team name or inviter', () => {
    expect(getInvitationTitle(undefined, undefined)).toBe(
      'You have been invited to join a team',
    )
    expect(getInvitationTitle('Cats', 'Jo')).toBe(
      'You have been invited to join the team Cats by Jo',
    )
  })

  it('never shows a signed-in user the sign-up prompt, then shows the joined team', async () => {
    const profile = Promise.withResolvers<void>()
    const verification = Promise.withResolvers<void>()
    const invitationRead = vi.fn()
    let verificationRequested = false
    server.use(
      http.get(`${REPO}${USER_PROFILE}`, async () => {
        await profile.promise
        return HttpResponse.json(mockUserProfileData)
      }),
      http.post(INVITATION_URL, () => {
        invitationRead()
        return HttpResponse.json(emailInvitation)
      }),
      http.get(`${INVITATION_URL}/inviteeVerificationSignedToken`, async () => {
        verificationRequested = true
        await verification.promise
        return HttpResponse.json({ membershipInvitationId: INVITATION_ID })
      }),
      http.put(
        `${INVITATION_URL}/inviteeId`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.put(
        `${REPO}/repo/v1/team/:teamId/member/:memberId`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    )
    renderPage()

    // Before the user is known, an invitation could be shown to anyone
    await delay(100)
    expect(
      screen.queryByRole('link', { name: REGISTER_TEXT }),
    ).not.toBeInTheDocument()

    // The invitation has been read, but the user is not sent on yet
    profile.resolve()
    await waitFor(() => expect(verificationRequested).toBe(true))
    expect(invitationRead).toHaveBeenCalledOnce()
    expect(
      screen.queryByRole('link', { name: REGISTER_TEXT }),
    ).not.toBeInTheDocument()

    verification.resolve()
    await expectReplacedWith(`/Team:${MOCK_TEAM_ID}`)
    expect(displayToast).toHaveBeenCalledWith(JOINED_TEAM_TEXT, 'success')
  })
})
