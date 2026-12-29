import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { MOCK_ANONYMOUS_PRINCIPAL_ID } from '@/mocks/realm/mockRealmPrincipal'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
  mockUserProfileData,
  mockUserProfileData2,
} from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { USER_PROFILE, USER_PROFILE_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import {
  OAUTH_BOUND_TOKEN,
  parseProfilePlaceToken,
} from '@/utils/places/ProfilePlaceToken'
import { getTeamSearchPath } from '@/utils/places/TeamSearchPlaceToken'
import type { UserProfile } from '@sage-bionetworks/synapse-types'
import {
  getDefaultNormalizer,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  DataRouter,
  RouterProvider,
  useLocation,
} from 'react-router'
import ProfilePage, {
  AREA_BANNERS,
  getOtherUserProfileTitle,
  getProfileDisplayName,
  OAUTH_BOUND_TEXT,
  PLEASE_LOGIN_TEXT,
  PROFILE_AREA_TITLES,
  SEARCH_TEAMS_TEXT,
} from './ProfilePage'
import type { ProfileProjectsAreaProps } from './ProfileProjectsArea'
import type { ProfileTeamsAreaProps } from './ProfileTeamsArea'

// Each area has its own tests; here they only show what the page gave them
vi.mock(import('./UserProfileDetails'), async importOriginal => ({
  ...(await importOriginal()),
  default: vi.fn(({ userId, isOwner }) => (
    <div>{`Details of ${userId}${isOwner ? ', owner' : ''}`}</div>
  )),
}))
vi.mock(import('./ProfileProjectsArea'), async importOriginal => ({
  ...(await importOriginal()),
  default: vi.fn(
    ({ userId, projectFilter, teamId }: ProfileProjectsAreaProps) => (
      <div>{`Projects of ${userId}: ${projectFilter} ${teamId ?? ''}`}</div>
    ),
  ),
}))
vi.mock(import('./ProfileTeamsArea'), async importOriginal => ({
  ...(await importOriginal()),
  default: vi.fn(
    ({ userId, searchText, onSearchTextChange }: ProfileTeamsAreaProps) => (
      <div>
        {`Teams of ${userId}`}
        <input
          aria-label="Team name"
          value={searchText}
          onChange={event => onSearchTextChange(event.target.value)}
        />
      </div>
    ),
  ),
}))
vi.mock(import('./ProfileChallengesArea'), async importOriginal => ({
  ...(await importOriginal()),
  default: vi.fn(({ userId, displayName }) => (
    <div>{`Challenges of ${userId} (${displayName})`}</div>
  )),
}))
vi.mock(
  import('@/components/favorites/FavoritesPage'),
  async importOriginal => ({
    ...(await importOriginal()),
    default: vi.fn(() => <div>Favorites list</div>),
  }),
)
vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ME = String(MOCK_USER_ID)
const OTHER = String(MOCK_USER_ID_2)
const ANY_AREA_CONTENT = /^(Details|Projects|Teams|Challenges) of|^Favorites/

function ProfileRoute() {
  const { token } = parsePlaceUrl(useLocation().pathname)!
  return <ProfilePage place={parseProfilePlaceToken(token)} />
}

let router: DataRouter

function renderPage(
  path: string,
  {
    signedIn = true,
    cachedCurrentUserProfile,
  }: { signedIn?: boolean; cachedCurrentUserProfile?: UserProfile } = {},
) {
  router = createMemoryRouter([{ path: '*', element: <ProfileRoute /> }], {
    initialEntries: [path],
  })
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

function failRequest(url: string, method: 'get' | 'post', reason: string) {
  server.use(
    http[method](url, () => HttpResponse.json({ reason }, { status: 404 })),
  )
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.mocked(displayToast).mockClear()
  })

  it.each(['v/projects', OAUTH_BOUND_TOKEN])(
    'asks a signed-out user to log in for %s',
    async token => {
      renderPage(`/Profile:${token}`, { signedIn: false })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        PLEASE_LOGIN_TEXT,
      )
      expect(screen.queryByText(ANY_AREA_CONTENT)).toBeNull()
      expect(vi.mocked(displayToast)).not.toHaveBeenCalled()
    },
  )

  it("asks a signed-out user to log in for v/projects, though the anonymous user's profile is cached", async () => {
    renderPage('/Profile:v/projects', {
      signedIn: false,
      cachedCurrentUserProfile: {
        ...mockUserProfileData,
        ownerId: String(MOCK_ANONYMOUS_PRINCIPAL_ID),
      },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      PLEASE_LOGIN_TEXT,
    )
    expect(screen.queryByText(ANY_AREA_CONTENT)).toBeNull()
    expect(router.state.location.pathname).toBe('/Profile:v/projects')
  })

  it("replaces 'v' with the signed-in user's ID, then shows their area", async () => {
    renderPage('/Profile:V/projects/team/5')

    await expectReplacedWith(`/Profile:${ME}/projects/team/5`)
    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: PROFILE_AREA_TITLES.projects,
      }),
    ).toBeVisible()
    expect(screen.getByText(`Projects of ${ME}: team 5`)).toBeVisible()
  })

  it("looks up a username, replaces it with the user's ID, then shows their profile", async () => {
    renderPage(`/Profile:${MOCK_USER_NAME_2}`)

    await expectReplacedWith(`/Profile:${OTHER}/profile`)
    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: getOtherUserProfileTitle(
          getProfileDisplayName(mockUserProfileData2),
        ),
      }),
    ).toBeVisible()
    expect(screen.getByText(`Details of ${OTHER}`)).toBeVisible()
  })

  it('shows an error when no user has the username', async () => {
    failRequest(
      `${REPO}/repo/v1/principal/alias`,
      'post',
      'No principal has that alias',
    )
    renderPage('/Profile:nobody/projects')

    expect(await screen.findByText('No principal has that alias')).toBeVisible()
    expect(screen.queryByText(ANY_AREA_CONTENT)).toBeNull()
  })

  it("shows the error when the user's profile can't be loaded", async () => {
    failRequest(`${REPO}${USER_PROFILE_ID('12345')}`, 'get', 'No such user')
    renderPage('/Profile:12345/profile')

    expect(await screen.findByText('No such user')).toBeVisible()
    expect(screen.queryByText(ANY_AREA_CONTENT)).toBeNull()
  })

  it("shows the error when the signed-in user's profile can't be loaded", async () => {
    failRequest(`${REPO}${USER_PROFILE}`, 'get', 'Session expired')
    renderPage(`/Profile:${ME}/projects`)

    expect(await screen.findByText('Session expired')).toBeVisible()
    expect(screen.queryByText(ANY_AREA_CONTENT)).toBeNull()
  })

  it.each([
    ['another user', true],
    ['a signed-out user', false],
  ])(
    "shows %s only the profile area of someone's profile, replacing any other area before showing it",
    async (_who, signedIn) => {
      renderPage(`/Profile:${OTHER}/teams`, { signedIn })

      await expectReplacedWith(`/Profile:${OTHER}/profile`)
      expect(await screen.findByText(`Details of ${OTHER}`)).toBeVisible()
      expect(screen.queryByText(/^Teams of/)).toBeNull()
      expect(screen.queryByText(AREA_BANNERS.teams!.title)).toBeNull()
    },
  )

  it("shows someone's profile area while their name loads", async () => {
    server.use(
      http.get(`${REPO}${USER_PROFILE_ID(OTHER)}`, async () => {
        await delay('infinite')
        return HttpResponse.json(mockUserProfileData2)
      }),
    )
    renderPage(`/Profile:${OTHER}/profile`)

    expect(await screen.findByText(`Details of ${OTHER}`)).toBeVisible()
  })

  it('tells the user their external account is linked, then shows their profile', async () => {
    renderPage(`/Profile:${OAUTH_BOUND_TOKEN}`)

    await expectReplacedWith(`/Profile:${ME}/profile`)
    expect(vi.mocked(displayToast)).toHaveBeenCalledWith(
      OAUTH_BOUND_TEXT,
      'success',
    )
    expect(await screen.findByText(`Details of ${ME}, owner`)).toBeVisible()
  })

  it("titles the owner's profile, and the page with their name and username", async () => {
    renderPage(`/Profile:${ME}/profile`)

    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: PROFILE_AREA_TITLES.profile,
      }),
    ).toBeVisible()
    expect(screen.getByText(`Details of ${ME}, owner`)).toBeVisible()
    await waitFor(() =>
      expect(document.title).toBe(`First Last (${MOCK_USER_NAME})`),
    )
  })

  it.each([
    ['projects', `Projects of ${ME}: all`],
    ['teams', `Teams of ${ME}`],
    [
      'challenges',
      `Challenges of ${ME} (${getProfileDisplayName(mockUserProfileData)})`,
    ],
    ['favorites', 'Favorites list'],
  ] as const)(
    "shows the owner's %s area under its header and banner",
    async (area, content) => {
      renderPage(`/Profile:${ME}/${area}`)

      expect(
        await screen.findByRole('heading', {
          level: 3,
          name: PROFILE_AREA_TITLES[area],
        }),
      ).toBeVisible()
      expect(screen.getByText(AREA_BANNERS[area]!.title)).toBeVisible()
      // The display name's spaces are non-breaking, as the page writes them
      expect(
        screen.getByText(content, {
          normalizer: getDefaultNormalizer({ collapseWhitespace: false }),
        }),
      ).toBeVisible()
      await waitFor(() =>
        expect(document.title).toBe(`${MOCK_USER_NAME} - ${area}`),
      )
    },
  )

  it("searches the Teams area's team name from its banner", async () => {
    const user = userEvent.setup()
    renderPage(`/Profile:${ME}/teams`)

    await user.type(
      await screen.findByRole('textbox', { name: 'Team name' }),
      'cancer',
    )
    await user.click(screen.getByRole('button', { name: SEARCH_TEAMS_TEXT }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(getTeamSearchPath('cancer')),
    )
  })
})
