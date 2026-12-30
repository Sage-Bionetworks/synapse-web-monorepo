import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { encodeSignedToken } from '@/mocks/team/mockSignedToken'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import {
  JoinTeamSignedTokenConcreteTypeEnum,
  MembershipInvtnSignedTokenConcreteTypeEnum,
  NewUserSignedTokenConcreteTypeEnum,
  NotificationSettingsSignedTokenConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, DataRouter, RouterProvider } from 'react-router'
import SignedTokenPage, {
  getTokenNotSupportedText,
  INVALID_TOKEN_TEXT,
  NOT_YET_IMPLEMENTED_TEXT,
  UNSUBSCRIBE_MISSED_ITEMS,
  UNSUBSCRIBE_TITLE,
} from './SignedTokenPage'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TEAM_ID = '3456'
const AR_URL = `${REPO}/repo/v1/team/:teamId/accessRequirement`
const JOINED_MESSAGE = 'You have joined the team'

const joinTeamToken = {
  concreteType:
    JoinTeamSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_JoinTeamSignedToken,
  hmac: 'hmac',
  teamId: TEAM_ID,
  userId: String(MOCK_USER_ID),
  memberId: '999',
}
const notificationToken = {
  concreteType:
    NotificationSettingsSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_message_NotificationSettingsSignedToken,
  hmac: 'hmac',
  userId: String(MOCK_USER_ID),
  settings: { sendEmailNotifications: false },
}

let router: DataRouter

function renderPage(signedToken: string | undefined, { signedIn = true } = {}) {
  router = createMemoryRouter(
    [
      {
        path: '/SignedToken:x',
        element: <SignedTokenPage signedToken={signedToken} />,
      },
      { path: '*', element: <div>Another page</div> },
    ],
    { initialEntries: ['/SignedToken:x'] },
  )
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(signedIn ? undefined : { accessToken: undefined }),
  })
}

async function expectReplacedWith(path: string) {
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
  expect(router.state.historyAction).toBe('REPLACE')
}

function useAccessRequirements(results: object[]) {
  server.use(
    http.get(AR_URL, () =>
      HttpResponse.json({ results, totalNumberOfResults: results.length }),
    ),
  )
}

function captureJoin() {
  const requests: Request[] = []
  server.use(
    http.put(`${REPO}/repo/v1/teamMember`, ({ request }) => {
      requests.push(request.clone())
      return HttpResponse.json({ message: JOINED_MESSAGE })
    }),
  )
  return requests
}

/** The URLs the page requests */
function recordRequests() {
  const urls: string[] = []
  const listener = ({ request }: { request: Request }) => {
    urls.push(request.url)
  }
  server.events.on('request:start', listener)
  onTestFinished(() => {
    server.events.removeListener('request:start', listener)
  })
  return urls
}

describe('SignedTokenPage', () => {
  beforeEach(() => {
    vi.mocked(displayToast).mockClear()
  })

  it.each([
    ['a place token with no signed token', undefined],
    ['a token that is not hex', 'not-hex'],
    ['hex that is not JSON', '7a7a'],
    ['JSON null', encodeSignedToken(null as unknown as object)],
    ['a JSON number', encodeSignedToken(5 as unknown as object)],
  ])('shows an error for %s, with Continue to Home', async (_, token) => {
    renderPage(token)
    expect(await screen.findByText(INVALID_TOKEN_TEXT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute(
      'href',
      '/Home:0',
    )
  })

  it('shows that a new user token is not yet implemented', async () => {
    renderPage(
      encodeSignedToken({
        concreteType:
          NewUserSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_auth_NewUserSignedToken,
      }),
    )
    expect(
      await screen.findByText(NOT_YET_IMPLEMENTED_TEXT),
    ).toBeInTheDocument()
  })

  it('shows that other tokens are not supported', async () => {
    renderPage(
      encodeSignedToken({
        concreteType:
          'org.sagebionetworks.repo.model.principal.EmailValidationSignedToken',
      }),
    )
    expect(
      await screen.findByText(
        getTokenNotSupportedText(
          'org.sagebionetworks.repo.model.principal.EmailValidationSignedToken',
        ),
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('token not supported: EmailValidationSignedToken'),
    ).toBeInTheDocument()
  })

  it('sends a team invitation to its EmailInvitation place', async () => {
    const hex = encodeSignedToken({
      concreteType:
        MembershipInvtnSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_MembershipInvtnSignedToken,
      membershipInvitationId: '12',
    })
    renderPage(hex)
    await expectReplacedWith(`/EmailInvitation:${hex}`)
    expect(screen.getByText('Another page')).toBeInTheDocument()
  })

  describe('unsubscribe', () => {
    it('asks for confirmation listing what the user will miss, then unsubscribes', async () => {
      let body: unknown
      server.use(
        http.put(
          `${REPO}/repo/v1/notificationSettings`,
          async ({ request }) => {
            body = await request.json()
            return HttpResponse.json({ message: 'You have unsubscribed' })
          },
        ),
      )
      renderPage(encodeSignedToken(notificationToken))

      const dialog = await screen.findByRole('dialog', {
        name: UNSUBSCRIBE_TITLE,
      })
      const items = within(dialog).getAllByRole('listitem')
      expect(items.map(item => item.textContent)).toEqual(
        UNSUBSCRIBE_MISSED_ITEMS,
      )
      expect(UNSUBSCRIBE_MISSED_ITEMS).toHaveLength(8)

      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Unsubscribe' }),
      )
      expect(
        await screen.findByText('You have unsubscribed'),
      ).toBeInTheDocument()
      expect(body).toEqual(notificationToken)
      expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute(
        'href',
        '/Home:0',
      )
    })

    it('does not look up a user whose ID is not a number', async () => {
      const requests = recordRequests()
      renderPage(
        encodeSignedToken({ ...notificationToken, userId: '../../team/1?' }),
      )
      expect(
        await screen.findByRole('dialog', { name: UNSUBSCRIBE_TITLE }),
      ).toBeInTheDocument()
      expect(requests.filter(url => url.includes('team'))).toEqual([])
    })

    it('goes Home on Cancel without unsubscribing', async () => {
      const put = vi.fn()
      server.use(
        http.put(`${REPO}/repo/v1/notificationSettings`, () => {
          put()
          return HttpResponse.json({})
        }),
      )
      renderPage(encodeSignedToken(notificationToken))
      await userEvent.click(
        await screen.findByRole('button', { name: 'Cancel' }),
      )
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/Home:0'),
      )
      expect(put).not.toHaveBeenCalled()
    })
  })

  describe('join team', () => {
    it('joins a team without access requirements, then shows the team', async () => {
      useAccessRequirements([])
      const joins = captureJoin()
      renderPage(encodeSignedToken(joinTeamToken))

      await expectReplacedWith(`/Team:${TEAM_ID}`)
      expect(joins).toHaveLength(1)
      expect(await joins[0].json()).toEqual(joinTeamToken)
      expect(displayToast).toHaveBeenCalledWith(JOINED_MESSAGE, 'success')
    })

    it('sends the user to the team page to meet its access requirements', async () => {
      useAccessRequirements([{ id: 1, concreteType: 'x' }])
      const joins = captureJoin()
      renderPage(encodeSignedToken(joinTeamToken))

      await expectReplacedWith(`/Team:${TEAM_ID}`)
      expect(joins).toHaveLength(0)
      expect(displayToast).not.toHaveBeenCalled()
    })

    it('retries the lookup and the join once without the session when the session is rejected', async () => {
      const authorizations: (string | null)[] = []
      const rejectSession =
        (answer: () => Response) =>
        ({ request }: { request: Request }) => {
          const authorization = request.headers.get('Authorization')
          authorizations.push(authorization)
          return authorization
            ? HttpResponse.json({ reason: 'Invalid session' }, { status: 401 })
            : answer()
        }
      server.use(
        http.get(
          AR_URL,
          rejectSession(() =>
            HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
          ),
        ),
        http.put(
          `${REPO}/repo/v1/teamMember`,
          rejectSession(() => HttpResponse.json({ message: JOINED_MESSAGE })),
        ),
      )
      renderPage(encodeSignedToken(joinTeamToken))

      await expectReplacedWith(`/Team:${TEAM_ID}`)
      expect(authorizations.at(-1)).toBeNull()
      expect(authorizations.filter(value => value === null)).toHaveLength(2)
      expect(displayToast).toHaveBeenCalledWith(JOINED_MESSAGE, 'success')
    })

    it.each(['teamId', 'memberId'])(
      'does not use a token whose %s is not a number',
      async field => {
        const requests = recordRequests()
        renderPage(
          encodeSignedToken({ ...joinTeamToken, [field]: '../../user/1?' }),
        )
        expect(await screen.findByText(INVALID_TOKEN_TEXT)).toBeInTheDocument()
        expect(requests).toEqual([])
      },
    )

    it('shows why the join failed', async () => {
      useAccessRequirements([])
      server.use(
        http.put(`${REPO}/repo/v1/teamMember`, () =>
          HttpResponse.json({ reason: 'Token expired' }, { status: 403 }),
        ),
      )
      renderPage(encodeSignedToken(joinTeamToken))
      expect(await screen.findByText(/Token expired/)).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/SignedToken:x')
    })
  })

  it('works for a signed-out user', async () => {
    useAccessRequirements([])
    captureJoin()
    renderPage(encodeSignedToken(joinTeamToken), { signedIn: false })
    await expectReplacedWith(`/Team:${TEAM_ID}`)
    expect(parsePlaceUrl(router.state.location.pathname)?.token).toBe(TEAM_ID)
  })
})
