import { runInNewContext } from 'node:vm'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpHandler, HttpResponse } from 'msw'
import { renderToString } from 'react-dom/server'
import {
  createMemoryRouter,
  createRoutesStub,
  LoaderFunctionArgs,
  Outlet,
  RouterProvider,
  ShouldRevalidateFunctionArgs,
} from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import { HOMEPAGE_LINK } from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageNavBar'
import { PROFILE_AREA_TITLES } from 'synapse-react-client/components/profile/ProfilePage'
import { displayToast } from 'synapse-react-client/components/ToastMessage/ToastMessage'
import { mockListedProjects } from 'synapse-react-client/mocks/entity/mockListedProjects'
import { mockAgentSession } from 'synapse-react-client/mocks/chat/mockChat'
import {
  dispatchEntry,
  generateAsyncJobHandlers,
} from 'synapse-react-client/mocks/msw/handlers/asyncJobHandlers'
import { getChatbotHandlers } from 'synapse-react-client/mocks/msw/handlers/chatHandlers'
import { getGeoDataHandlers } from 'synapse-react-client/mocks/msw/handlers/geoDataHandlers'
import { MOCK_SYNAPSE_VERSION } from 'synapse-react-client/mocks/msw/handlers/versionHandlers'
import { server } from 'synapse-react-client/mocks/msw/server'
import { MOCK_ACCESS_TOKEN } from 'synapse-react-client/mocks/MockSynapseContext'
import { mockQueryResultBundle as mockDataCatalogQueryResultBundle } from 'synapse-react-client/mocks/mockDataCatalogQuery'
import { mockQueryResultBundle as mockSourceAppConfigQueryResultBundle } from 'synapse-react-client/mocks/mockSourceAppConfigQuery'
import { MOCK_REALM_PRINCIPAL } from 'synapse-react-client/mocks/realm/mockRealmPrincipal'
import {
  MOCK_USER_ID,
  mockUserBundle,
} from 'synapse-react-client/mocks/user/mock_user_profile'
import { mockPaginatedEntityHeaders } from 'synapse-react-client/mocks/entity/mockEntity'
import { MOCK_TEAM_ID } from 'synapse-react-client/mocks/team/mockTeam'
import { encodeSignedToken } from 'synapse-react-client/mocks/team/mockSignedToken'
import { MANAGERS_TITLE } from 'synapse-react-client/components/team/TeamPage'
import {
  getWrongTypeText,
  SHOW_AR_TEXT,
} from 'synapse-react-client/components/governance/governanceTexts'
import { mockToUAccessRequirement } from 'synapse-react-client/mocks/accessRequirement/mockAccessRequirements'
import { ACCESS_REQUIREMENT_TITLE } from 'synapse-react-client/components/governance/AccessRequirementPage'
import { REVIEW_CURRENT_ACCESS_TITLE } from 'synapse-react-client/components/governance/AccessorGroupsPage'
import {
  DATA_ACCESS_TOKEN_SUBTEXT,
  DATA_ACCESS_TOKEN_TITLE,
} from 'synapse-react-client/components/governance/DataAccessApprovalTokenPage'
import { OPEN_SUBMISSIONS_TITLE } from 'synapse-react-client/components/governance/OpenSubmissionsPage'
import {
  CLEAR_STATE_FILTER_LABEL,
  PROFILE_VALIDATION_SUBMISSIONS_TITLE,
} from 'synapse-react-client/components/governance/ProfileValidationSubmissionsPage'
import { MOCK_FILE_ENTITY_ID } from 'synapse-react-client/mocks/entity/mockFileEntity'
import { FILE_PROVENANCE_TITLE } from 'synapse-react-client/components/entity/page/areas/FilesArea'
import {
  mockEntityRootWikiPage,
  mockEntityWikiPage,
} from 'synapse-react-client/mocks/mockWiki'
import {
  CHALLENGES_WIKI_OWNER_ID,
  WIKI_ALIASES,
} from 'synapse-react-client/utils/places/WikiPlaceToken'
import { SYNAPSE_FORUM_PROJECT_ID } from 'synapse-react-client/utils/places/DiscussionPlaceToken'
import {
  MOCK_FORUM_ID,
  mockDiscussionThreadBundle,
} from 'synapse-react-client/mocks/discussion/mock_discussion'
import { threadSubscriptions } from 'synapse-react-client/mocks/mockSubscription'
import { ERROR_PLACE_BACK_TEXT } from 'synapse-react-client/components/error/ErrorPlacePage'
import { ALL_USERS_MAP_TITLE } from 'synapse-react-client/components/GoogleMap/UserMapPage'
import {
  NO_PEOPLE_FOUND_TEXT,
  PEOPLE_SEARCH_TITLE,
} from 'synapse-react-client/components/PeopleSearch/PeopleSearchPage'
import { NOTIFICATION_SETTINGS_TITLE } from 'synapse-react-client/components/SubscriptionPage/SubscriptionSettingsPage'
import {
  ACCESS_REQUEST_SUBMISSION_SEARCH,
  AGENT_SESSION,
  TABLE_QUERY_ASYNC_GET,
  TABLE_QUERY_ASYNC_START,
  USER_BUNDLE,
} from 'synapse-react-client/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import {
  DEFAULT_PLACE_PATH,
  getPlacePath,
  parsePlaceUrl,
  PLACE_PREFIXES,
  PlacePrefix,
} from 'synapse-react-client/utils/places/PlaceUrl'
import {
  ACCESS_TOKEN_COOKIE_KEY,
  ONE_SAGE_APPID_QUERY_PARAM_KEY,
} from 'synapse-react-client/utils/SynapseConstants'
import AppShell, { handle as shellHandle } from './layouts/AppShell'
import PlacePage, {
  loader as placeLoader,
  shouldRevalidate as placeShouldRevalidate,
} from './pages/PlacePage'
import { NonceProvider } from './nonce'
import Root, {
  ErrorBoundary,
  Layout,
  loader as rootLoader,
  meta as rootMeta,
} from './root'
import { SYNAPSE_DESCRIPTION } from './placeMetadata'
import { PLACE_ROUTES } from './placeRoutes'
import { setSignedOutNotice, SIGNED_OUT_TEXT } from './signOutNotice'
import { CHALLENGES_TITLE } from './places/ChallengesPage'
import { CURATOR_DASHBOARD_TITLE } from './places/CuratorDashboardPage'
import { GRID_TITLE } from './places/GridPage'
import { SYNAPSE_FORUM_TITLE } from './places/SynapseForumPage'
import {
  DATA_CATALOG_DESCRIPTION,
  DATA_CATALOG_TITLE,
} from './places/dataCatalogPageMetadata'

// jsdom has no matchMedia, which the toast container needs to show a toast
vi.mock(
  import('synapse-react-client/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const App = createRoutesStub([
  {
    Component: Root,
    loader: rootLoader,
    ErrorBoundary,
    children: [
      {
        Component: AppShell,
        handle: shellHandle,
        // As routes.ts mounts the place page
        children: [
          { index: true, Component: PlacePage, loader: placeLoader },
          { path: '*', Component: PlacePage, loader: placeLoader },
        ],
      },
      {
        path: '/broken',
        loader: () => {
          throw new Error('The page failed to load')
        },
        Component: () => null,
      },
    ],
  },
])

/** The nav drawer's signed-in requests that synapse-react-client's default handlers don't answer. */
function mockSignedInNavDrawerRequests() {
  server.use(
    ...generateAsyncJobHandlers(
      dispatchEntry(
        'org.sagebionetworks.repo.model.download.DownloadListQueryRequest',
        () => ({
          concreteType:
            'org.sagebionetworks.repo.model.download.DownloadListQueryResponse',
          responseDetails: {
            concreteType:
              'org.sagebionetworks.repo.model.download.FilesStatisticsResponse',
            totalNumberOfFiles: 0,
            numberOfFilesAvailableForDownload: 0,
            numberOfFilesAvailableForDownloadAndEligibleForPackaging: 0,
            numberOfFilesRequiringAction: 0,
            sumOfFileSizesAvailableForDownload: 0,
          },
        }),
      ),
      {
        asyncTypeServicePaths: {
          requestPath: '/repo/v1/download/list/query/async/start',
          responsePath: token =>
            `/repo/v1/download/list/query/async/get/${token}`,
        },
      },
    ),
    http.post(`${REPO}/repo/v1/curation/task/list`, () =>
      HttpResponse.json({ page: [] }),
    ),
  )
}

/** Signs the user in with a stored token. */
function mockSignedIn() {
  document.cookie = `${ACCESS_TOKEN_COOKIE_KEY}=${MOCK_ACCESS_TOKEN}; path=/`
  mockSignedInNavDrawerRequests()
}

/** With no stored token the session is the anonymous user's. */
function mockSignedOut() {
  server.use(
    http.post(`${REPO}/auth/v1/oauth2/introspect`, () =>
      HttpResponse.json({
        active: true,
        sub: MOCK_REALM_PRINCIPAL.anonymousUser,
      }),
    ),
  )
}

/** Answers every query of a table (or of every table, given `:id`) with one result. */
function mockTableQuery(tableId: string, result: object) {
  return generateAsyncJobHandlers(
    dispatchEntry(
      'org.sagebionetworks.repo.model.table.QueryBundleRequest',
      () => result,
    ),
    {
      asyncTypeServicePaths: {
        requestPath: TABLE_QUERY_ASYNC_START(tableId),
        responsePath: token => TABLE_QUERY_ASYNC_GET(tableId, token),
      },
    },
  )
}

// SageResourcesPopover's default table of Sage resources, in the navigation bar of the home and plans pages
const SAGE_RESOURCES_TABLE_ID = 'syn45291362'
/** Text the Synapse footer always shows, signed in or out */
const FOOTER_TEXT = 'Powered by Sage Bionetworks'

const PLACES_WITH_VIEWS = PLACE_PREFIXES.filter(
  prefix => PLACE_ROUTES[prefix].view,
)

const MOCK_THREAD_SUBSCRIPTION = threadSubscriptions.find(
  subscription => subscription.objectId === mockDiscussionThreadBundle.id,
)!

type PageExpectation = {
  /** The place token; `0` if not given */
  token?: string
  /** The page header's title, for pages with one */
  title?: string
  /** Text the page shows, for pages whose title alone doesn't show what the token named */
  content?: string
  /** The name of a button the page shows, for pages whose title and text don't show what the token named */
  button?: string
  /** The name of a link the page shows, for pages that show little else */
  link?: string
  handlers: HttpHandler[]
}

/** What each place's page shows, and the requests it makes that the default handlers don't answer. */
const PLACE_PAGES = {
  Team: {
    token: String(MOCK_TEAM_ID),
    content: MANAGERS_TITLE,
    handlers: [],
  },
  TeamSearch: {
    token: 'Team',
    title: 'Team Search',
    content: 'No teams found.',
    handlers: [
      http.get(`${REPO}/repo/v1/teams`, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
    ],
  },
  // Each token names a valid subject or access requirement, so the page shows what the wrapper parsed from it
  AccessRequirements: {
    token: 'ID=syn12664802&TYPE=ENTITY',
    content: 'What do I need to do?',
    handlers: [],
  },
  AccessRequirement: {
    token: `AR_ID=${mockToUAccessRequirement.id}`,
    title: `${ACCESS_REQUIREMENT_TITLE}: ${mockToUAccessRequirement.name}`,
    handlers: [],
  },
  ACT: {
    token: 'state=SUBMITTED',
    title: PROFILE_VALIDATION_SUBMISSIONS_TITLE,
    button: CLEAR_STATE_FILTER_LABEL,
    handlers: [],
  },
  // A Terms of Use requirement has no submissions, so the page names its type without listing any
  ACTDataAccessSubmissions: {
    token: `AR_ID=${mockToUAccessRequirement.id}`,
    content: getWrongTypeText(mockToUAccessRequirement.concreteType),
    handlers: [],
  },
  ACTDataAccessSubmissionDashboard: {
    token: 'default',
    content: OPEN_SUBMISSIONS_TITLE,
    handlers: [],
  },
  ACTAccessApprovals: {
    token: `AR_ID=${mockToUAccessRequirement.id}&ACCESSOR_USER_ID=${MOCK_USER_ID}`,
    content: SHOW_AR_TEXT,
    handlers: [],
  },
  DataAccessApprovalToken: {
    token: 'default',
    content: DATA_ACCESS_TOKEN_TITLE,
    handlers: [],
  },
  SignedToken: {
    token: encodeSignedToken({
      concreteType:
        'org.sagebionetworks.repo.model.message.NotificationSettingsSignedToken',
      userId: String(MOCK_USER_ID),
      settings: {},
    }),
    content: 'Are you sure you want to stop receiving messages from Synapse?',
    handlers: [],
  },
  EmailInvitation: {
    token: encodeSignedToken({
      concreteType: 'org.sagebionetworks.repo.model.MembershipInvtnSignedToken',
      membershipInvitationId: '77',
    }),
    // A signed-in user's valid invitation only redirects, so the page shows why a missing one can't be accepted
    content: 'Invitation not found',
    handlers: [
      http.post(`${REPO}/repo/v1/membershipInvitation/:id`, () =>
        HttpResponse.json({ reason: 'Invitation not found' }, { status: 404 }),
      ),
    ],
  },
  Trash: {
    title: 'Trash Can',
    content: 'Your trash can is currently empty.',
    handlers: [
      http.get(`${REPO}/repo/v1/trashcan/view`, () =>
        HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
      ),
    ],
  },
  Profile: {
    // `v` is the signed-in user, whose favorites the area lists
    token: 'v/favorites',
    title: 'Your Favorites',
    content: mockPaginatedEntityHeaders.results[0].name,
    handlers: [],
  },
  Quiz: {
    title: 'Certification Quiz',
    // The mock user is certified, so the quiz shows the result of the test they passed
    content: 'Quiz Passed',
    handlers: [
      http.get(`${REPO}/repo/v1//user/:id/certifiedUserPassingRecord`, () =>
        HttpResponse.json({
          quizId: 1,
          passed: true,
          passedOn: '2026-01-01T00:00:00.000Z',
          score: 30,
          corrections: [],
        }),
      ),
      http.get(`${REPO}/repo/v1/certifiedUserTest`, () =>
        HttpResponse.json({ id: 1, header: '', questions: [] }),
      ),
    ],
  },
  OAuthClientEditor: {
    title: 'OAuth Client Manager',
    content: 'Client',
    handlers: [
      http.get(`${REPO}/auth/v1/oauth2/client`, () =>
        HttpResponse.json({ results: [] }),
      ),
    ],
  },
  Following: { title: 'Following', content: 'Project Forums', handlers: [] },
  DownloadCart: {
    title: 'Your Download List',
    content: 'No actions are currently required.',
    handlers: [],
  },
  TrustCenter: {
    token: 'TermsOfService',
    content: 'Synapse Terms of Service',
    handlers: [
      http.get(
        'https://cdn.jsdelivr.net/gh/Sage-Bionetworks/Sage-Governance-Documents@:tag/Terms.md',
        () => HttpResponse.text('# Synapse Terms of Service'),
      ),
    ],
  },
  Chat: {
    // SynapseWebClient decoded the chatbot's name as a query string
    token: 'chatbotName=Data+Curator%21',
    content: 'Data Curator!',
    handlers: [],
  },
  Plans: {
    content: 'Explore Synapse plans',
    handlers: mockTableQuery(
      SAGE_RESOURCES_TABLE_ID,
      mockSourceAppConfigQueryResultBundle,
    ),
  },
  Home: {
    token: parsePlaceUrl(HOMEPAGE_LINK)!.token,
    content: 'About Sage Bionetworks',
    handlers: mockTableQuery(':id', mockSourceAppConfigQueryResultBundle),
  },
  DataCatalog: {
    content:
      "The Accelerating Medicines Partnership Alzheimer's Disease Diverse Cohorts Study",
    handlers: mockTableQuery(':id', mockDataCatalogQueryResultBundle),
  },
  Grid: {
    // Without a curation session in its URL, the grid says so; opening one needs the grid's websocket
    content: 'Missing sessionId',
    handlers: [],
  },
  SearchV2: {
    content: 'Filter Search Results',
    // Portal banners beside the results
    handlers: mockTableQuery(':id', mockSourceAppConfigQueryResultBundle),
  },
  CuratorDashboard: {
    title: 'Curator Dashboard',
    content: 'There are currently no curation tasks assigned to you.',
    handlers: [],
  },
  DataAccessManagement: {
    token: 'default',
    title: 'Data Access Management',
    content: 'Submissions',
    handlers: [
      // A reviewer of access requests sees the dashboard's tabs for them
      http.get(`${REPO}${USER_BUNDLE}`, () =>
        HttpResponse.json({ ...mockUserBundle, isARReviewer: true }),
      ),
    ],
  },
  RequestHistory: {
    token: 'default',
    content: 'You have no access requests',
    handlers: [
      http.post(`${REPO}/repo/v1/dataAccessSubmission/userRequests`, () =>
        HttpResponse.json({ results: [] }),
      ),
      // The user's in-flight eDUC signatures
      http.post(`${REPO}/repo/v1/dataAccessRequest/list`, () =>
        HttpResponse.json({ results: [] }),
      ),
    ],
  },
  Synapse: {
    // The mock file, in the Files tab of its project
    token: MOCK_FILE_ENTITY_ID,
    content: FILE_PROVENANCE_TITLE,
    handlers: [],
  },
  Wiki: {
    // The root page of the mock entity's wiki, which has a subpage
    token: `${MOCK_FILE_ENTITY_ID}/ENTITY`,
    content: mockEntityRootWikiPage.markdown,
    handlers: [],
  },
  Challenges: {
    // The mock root wiki page, as the Challenges project's; the page has no header
    content: mockEntityRootWikiPage.markdown,
    handlers: [
      http.get(
        `${REPO}/repo/v1/entity/${CHALLENGES_WIKI_OWNER_ID}/wikikey`,
        () =>
          HttpResponse.json({
            ownerObjectId: CHALLENGES_WIKI_OWNER_ID,
            ownerObjectType: 'ENTITY',
            wikiPageId: mockEntityRootWikiPage.id,
          }),
      ),
    ],
  },
  Help: {
    token: 'Governance',
    content: 'How Synapse is governed',
    handlers: [
      http.get(
        `${REPO}/repo/v1/entity/${WIKI_ALIASES.Governance.ownerObjectId}/wiki/${WIKI_ALIASES.Governance.wikiPageId}`,
        () =>
          HttpResponse.json({
            ...mockEntityRootWikiPage,
            id: WIKI_ALIASES.Governance.wikiPageId,
            markdown: 'How Synapse is governed',
          }),
      ),
    ],
  },
  StandaloneWiki: {
    token: `${MOCK_FILE_ENTITY_ID}/ENTITY/${mockEntityWikiPage.id}`,
    content: mockEntityWikiPage.markdown,
    handlers: [],
  },
  SynapseForum: {
    token: 'default',
    title: SYNAPSE_FORUM_TITLE,
    // A thread of the mock forum, whose threads the default discussion handlers serve
    content: mockDiscussionThreadBundle.title,
    handlers: [
      http.get(
        `${REPO}/repo/v1/project/${SYNAPSE_FORUM_PROJECT_ID}/forum`,
        () =>
          HttpResponse.json({
            id: MOCK_FORUM_ID,
            projectId: SYNAPSE_FORUM_PROJECT_ID,
          }),
      ),
    ],
  },
  // With no last place, a signed-in user goes to their projects, as SynapseWebClient did
  LoginPlace: {
    title: PROFILE_AREA_TITLES.projects,
    handlers: [],
  },
  Error: {
    // SynapseWebClient's servlets form-encoded the message
    token: 'Page+not+found',
    content: 'Page not found',
    link: ERROR_PLACE_BACK_TEXT,
    handlers: [],
  },
  Map: {
    token: 'all',
    title: ALL_USERS_MAP_TITLE,
    handlers: getGeoDataHandlers(),
  },
  PeopleSearch: {
    // No mock user's name starts with the term
    token: 'NoSuchPerson',
    title: PEOPLE_SEARCH_TITLE,
    content: NO_PEOPLE_FOUND_TEXT,
    handlers: [],
  },
  Subscription: {
    // The mock user's subscription to the mock thread, as a notification email links it
    token: `subscriptionID=${MOCK_THREAD_SUBSCRIPTION.subscriptionId}`,
    title: NOTIFICATION_SETTINGS_TITLE,
    content: mockDiscussionThreadBundle.title,
    handlers: [],
  },
} satisfies Partial<Record<PlacePrefix, PageExpectation>>

describe('the app shell', () => {
  beforeEach(() => {
    // The mock user bundle is an access requirement reviewer, signed in or not, so the drawer counts submissions
    server.use(
      http.post(`${REPO}${ACCESS_REQUEST_SUBMISSION_SEARCH}`, () =>
        HttpResponse.json({ results: [] }),
      ),
    )
  })

  afterEach(() => {
    document.cookie = `${ACCESS_TOKEN_COOKIE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
    // The app remembers the last place the user visited in this tab
    sessionStorage.clear()
  })

  it('shows a signed-in user the not-found page for an unknown path, inside the nav drawer and footer', async () => {
    mockSignedIn()

    render(<App initialEntries={['/no/such/place']} />)

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
    expect(
      await screen.findByRole('button', { name: 'Projects' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(`repo: ${MOCK_SYNAPSE_VERSION.version}`),
    ).toBeInTheDocument()
  })

  it("names the app to OneSage in the user's account links", async () => {
    mockSignedIn()
    render(<App initialEntries={['/no/such/place']} />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Your Account' }),
    )

    const accountSettings = new URL(
      screen
        .getByRole('link', { name: 'Account Settings' })
        .getAttribute('href')!,
    )
    // The test app is served from localhost
    expect(
      accountSettings.searchParams.get(ONE_SAGE_APPID_QUERY_PARAM_KEY),
    ).toBe('localhost')
  })

  it('offers a signed-out user sign-in from the nav drawer', async () => {
    mockSignedOut()
    render(<App initialEntries={['/no/such/place']} />)

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
  })

  // A page's code loads on first use, and the larger pages take a while to transform in a cold test run
  const PAGE_LOAD_WAIT = { timeout: 4000 }

  it.each(PLACES_WITH_VIEWS)(
    'shows a signed-in user the %s page at its SynapseWebClient URL',
    async prefix => {
      const page: PageExpectation | undefined =
        PLACE_PAGES[prefix as keyof typeof PLACE_PAGES]
      if (!page) {
        throw new Error(`Add what the ${prefix} page shows to PLACE_PAGES`)
      }
      mockSignedIn()
      server.use(...page.handlers)
      render(<App initialEntries={[getPlacePath(prefix, page.token ?? '0')]} />)

      if (page.title) {
        expect(
          await screen.findByRole(
            'heading',
            { name: page.title },
            PAGE_LOAD_WAIT,
          ),
        ).toBeVisible()
      }
      if (page.content) {
        expect(
          await screen.findByText(page.content, undefined, PAGE_LOAD_WAIT),
        ).toBeVisible()
      }
      if (page.button) {
        expect(
          await screen.findByRole(
            'button',
            { name: page.button },
            PAGE_LOAD_WAIT,
          ),
        ).toBeVisible()
      }
      if (page.link) {
        expect(
          await screen.findByRole('link', { name: page.link }, PAGE_LOAD_WAIT),
        ).toBeVisible()
      }
    },
    2 * PAGE_LOAD_WAIT.timeout,
  )

  it(
    'returns a signed-in user from LoginPlace to the last place they visited',
    async () => {
      mockSignedIn()
      const lastPlacePath = getPlacePath('Team', String(MOCK_TEAM_ID))
      const { unmount } = render(<App initialEntries={[lastPlacePath]} />)
      expect(
        await screen.findByText(MANAGERS_TITLE, undefined, PAGE_LOAD_WAIT),
      ).toBeVisible()
      unmount()

      // A later page load in the same tab
      render(<App initialEntries={[getPlacePath('LoginPlace', '0')]} />)

      expect(
        await screen.findByText(MANAGERS_TITLE, undefined, PAGE_LOAD_WAIT),
      ).toBeVisible()
      expect(
        screen.queryByRole('heading', { name: PROFILE_AREA_TITLES.projects }),
      ).not.toBeInTheDocument()
    },
    3 * PAGE_LOAD_WAIT.timeout,
  )

  it('tells the user they signed out on the page load after signing out', async () => {
    mockSignedOut()
    setSignedOutNotice()

    render(<App initialEntries={['/no/such/place']} />)

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
    expect(displayToast).toHaveBeenCalledExactlyOnceWith(
      SIGNED_OUT_TEXT,
      'info',
    )
  })

  it.each([
    ['a%7Cb', 'a|b'],
    ['DEFAULT', ''],
  ])(
    'prefills the data access approval token of the DataAccessApprovalToken:%s place with %j',
    async (token, prefill) => {
      mockSignedIn()
      render(
        <App
          initialEntries={[getPlacePath('DataAccessApprovalToken', token)]}
        />,
      )

      expect(
        await screen.findByRole(
          'textbox',
          { name: DATA_ACCESS_TOKEN_SUBTEXT },
          PAGE_LOAD_WAIT,
        ),
      ).toHaveValue(prefill)
    },
    2 * PAGE_LOAD_WAIT.timeout,
  )

  it('asks a signed-out user to sign in before showing a page that needs it', async () => {
    mockSignedOut()
    render(<App initialEntries={['/Trash:0']} />)

    expect(await screen.findByText('Redirecting to sign in...')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Trash Can' })).toBeNull()
  })

  it('shows a signed-out user a page SynapseWebClient showed to anyone', async () => {
    mockSignedOut()
    server.use(...PLACE_PAGES.Plans.handlers)
    render(<App initialEntries={['/Plans:0']} />)

    expect(await screen.findByText('Explore Synapse plans')).toBeVisible()
  })

  it('hides the nav drawer on a page where SynapseWebClient hid it', async () => {
    mockSignedOut()
    server.use(...PLACE_PAGES.Plans.handlers)
    render(<App initialEntries={['/Plans:0']} />)

    await screen.findByText('Explore Synapse plans')
    // A signed-out user's nav drawer offers sign-in
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull()
  })

  it('hides the footer on the grid page, which fills the viewport, and shows it again on the next page', async () => {
    mockSignedIn()
    server.use(...PLACE_PAGES.Trash.handlers)
    render(<App initialEntries={['/Grid:0']} />)

    await screen.findByText(PLACE_PAGES.Grid.content, undefined, PAGE_LOAD_WAIT)
    expect(screen.queryByText(FOOTER_TEXT)).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Trash Can' }))

    expect(
      await screen.findByRole('heading', { name: 'Trash Can' }, PAGE_LOAD_WAIT),
    ).toBeVisible()
    expect(screen.getByText(FOOTER_TEXT)).toBeVisible()
  })

  it.each([
    ['TermsOfService', 'Terms.md'],
    ['PrivacyPolicy', 'privacy.md'],
    ['Cookies', 'cookies.md'],
    ['Subprocessors', 'subprocessors.md'],
    ['ChildMinorAddendum', 'ChildMinorAddendum.md'],
  ])(
    'shows the Trust Center document %s names, %s',
    async (token, fileName) => {
      mockSignedOut()
      server.use(
        http.get(
          `https://cdn.jsdelivr.net/gh/Sage-Bionetworks/Sage-Governance-Documents@:tag/${fileName}`,
          () => HttpResponse.text(`# The document in ${fileName}`),
        ),
      )
      render(<App initialEntries={[`/TrustCenter:${token}`]} />)

      expect(
        await screen.findByText(`The document in ${fileName}`),
      ).toBeVisible()
      // Only the addendum is a form that people print and sign
      expect(screen.queryByRole('button', { name: 'Download' }) !== null).toBe(
        token === 'ChildMinorAddendum',
      )
    },
  )

  it('names a Trust Center document it does not know', async () => {
    mockSignedOut()
    render(<App initialEntries={['/TrustCenter:Unknown']} />)

    expect(
      await screen.findByText('Unrecognized document key: Unknown'),
    ).toBeVisible()
  })

  it("sends Chat's decoded initial message to the agent the URL names, as written", async () => {
    mockSignedIn()
    // jsdom has no layout; the chat scrolls to its newest message
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    const sessionRequests: unknown[] = []
    server.use(
      http.post(`${REPO}${AGENT_SESSION}`, async ({ request }) => {
        sessionRequests.push(await request.json())
        return HttpResponse.json(mockAgentSession, { status: 201 })
      }),
      ...getChatbotHandlers(REPO),
    )
    render(
      <App
        initialEntries={[
          '/Chat:initialMessage=Hello+there%21&agentRegistrationId=a%2B1',
        ]}
      />,
    )

    expect(await screen.findByText('Hello there!')).toBeVisible()
    await waitFor(() =>
      expect(sessionRequests).toEqual([
        expect.objectContaining({ agentRegistrationId: 'a%2B1' }),
      ]),
    )
  })

  // SynapseWebClient showed the default place at the site root
  it.each([DEFAULT_PLACE_PATH, '/'])(
    'sends a signed-in user from the home page at %s to their projects, as SynapseWebClient did',
    async path => {
      mockSignedIn()
      server.use(...PLACE_PAGES.Home.handlers)
      render(<App initialEntries={[path]} />)

      expect(
        await screen.findByRole(
          'heading',
          { name: PROFILE_AREA_TITLES.projects },
          PAGE_LOAD_WAIT,
        ),
      ).toBeVisible()
      const projectNames = new Set(
        mockListedProjects.map(project => project.header.name),
      )
      const projectList = await screen.findByRole(
        'table',
        undefined,
        PAGE_LOAD_WAIT,
      )
      expect(
        await within(projectList).findAllByRole(
          'link',
          { name: name => projectNames.has(name) },
          PAGE_LOAD_WAIT,
        ),
      ).not.toHaveLength(0)
    },
  )

  it.each([DEFAULT_PLACE_PATH, '/'])(
    'keeps a signed-out user on the home page at %s, without the nav drawer',
    async path => {
      mockSignedOut()
      server.use(...PLACE_PAGES.Home.handlers)
      render(<App initialEntries={[path]} />)

      // The home page waits for the session before it shows
      expect(await screen.findByText('About Sage Bionetworks')).toBeVisible()
      expect(screen.queryByText('Your projects')).toBeNull()
      // A signed-out user's nav drawer offers sign-in
      expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull()
    },
  )

  it('shows a signed-in user the home page its own link names', async () => {
    mockSignedIn()
    server.use(...PLACE_PAGES.Home.handlers)
    render(<App initialEntries={[HOMEPAGE_LINK]} />)

    // The home page offers the dashboard once it knows the user is signed in
    expect(
      await screen.findByRole('button', { name: 'View Dashboard' }),
    ).toBeVisible()
    expect(screen.queryByText('Your projects')).toBeNull()
  })

  it("puts back the app's description when the user leaves the Data Catalog", async () => {
    const description = document.createElement('meta')
    description.name = 'description'
    document.head.append(description)
    mockSignedOut()
    server.use(...PLACE_PAGES.DataCatalog.handlers)
    const router = createMemoryRouter(
      [
        {
          Component: Root,
          loader: rootLoader,
          children: [{ path: '*', Component: PlacePage, loader: placeLoader }],
        },
      ],
      { initialEntries: ['/DataCatalog:0'] },
    )
    render(<RouterProvider router={router} />)
    await waitFor(() =>
      expect(description.content).toBe(DATA_CATALOG_DESCRIPTION),
    )

    await router.navigate('/TrustCenter:Unknown')

    await waitFor(() => expect(description.content).toBe(SYNAPSE_DESCRIPTION))
    description.remove()
  })

  it.each([
    ['DataCatalog', DATA_CATALOG_TITLE],
    ['Grid', GRID_TITLE],
    ['CuratorDashboard', CURATOR_DASHBOARD_TITLE],
    ['Challenges', CHALLENGES_TITLE],
  ] as const)(
    'titles the %s page as SynapseWebClient did',
    async (prefix, title) => {
      // The title outlives a test's render
      document.title = ''
      mockSignedIn()
      server.use(...PLACE_PAGES[prefix].handlers)
      render(<App initialEntries={[getPlacePath(prefix, '0')]} />)

      await waitFor(() => expect(document.title).toBe(title))
    },
  )

  it.each([
    ['a Wiki token that names no wiki', '/Wiki:syn1', 'Not a wiki: syn1'],
    [
      'an unknown help page',
      '/Help:NoSuchAlias',
      'Help page not found: NoSuchAlias',
    ],
    [
      'an unknown standalone wiki alias',
      '/StandaloneWiki:NoSuchAlias',
      'Wiki alias not found: NoSuchAlias',
    ],
    [
      "a standalone wiki owner without the page, as SynapseWebClient didn't show either",
      '/StandaloneWiki:syn1/ENTITY',
      'Wiki alias not found: syn1/ENTITY',
    ],
    [
      'a standalone wiki with no name',
      '/StandaloneWiki:',
      'No wiki alias or key given.',
    ],
  ])('says why it shows no wiki for %s', async (_, path, message) => {
    mockSignedOut()
    render(<App initialEntries={[path]} />)

    expect(
      await screen.findByText(message, undefined, PAGE_LOAD_WAIT),
    ).toBeVisible()
  })

  it('shows a standalone wiki by its alias', async () => {
    mockSignedOut()
    const { ownerObjectId, wikiPageId } = WIKI_ALIASES.DigitalHealth
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/${ownerObjectId}/wiki/${wikiPageId}`,
        () =>
          HttpResponse.json({
            ...mockEntityRootWikiPage,
            id: wikiPageId,
            markdown: 'Digital health research',
          }),
      ),
    )
    render(<App initialEntries={['/StandaloneWiki:DigitalHealth']} />)

    expect(
      await screen.findByText(
        'Digital health research',
        undefined,
        PAGE_LOAD_WAIT,
      ),
    ).toBeVisible()
  })

  it("links a wiki's page tree to each page's Wiki place", async () => {
    mockSignedOut()
    render(<App initialEntries={[`/Wiki:${MOCK_FILE_ENTITY_ID}/ENTITY`]} />)

    const tree = await screen.findByRole(
      'navigation',
      { name: 'Wiki pages' },
      PAGE_LOAD_WAIT,
    )
    const subpageLink = await within(tree).findByRole('link', {
      name: mockEntityWikiPage.title,
    })
    expect(subpageLink).toHaveAttribute(
      'href',
      `/Wiki:${MOCK_FILE_ENTITY_ID}/ENTITY/${mockEntityWikiPage.id}`,
    )

    await userEvent.click(subpageLink)

    expect(await screen.findByText(mockEntityWikiPage.markdown)).toBeVisible()
  })

  function loadPlace(path: string) {
    return placeLoader({
      request: new Request(`https://www.synapse.org${path}`),
    } as LoaderFunctionArgs)
  }

  it('answers a place with a view with HTTP 200', async () => {
    expect(await loadPlace('/Trash:0')).toMatchObject({ metadata: null })
  })

  it('answers a path the app has no view for with HTTP 404', async () => {
    expect(await loadPlace('/Unknown:1')).toMatchObject({
      init: { status: 404 },
    })
  })

  function revalidates(
    from: string,
    to: string,
    defaultShouldRevalidate = true,
  ) {
    return placeShouldRevalidate({
      currentUrl: new URL(`https://www.synapse.org${from}`),
      nextUrl: new URL(`https://www.synapse.org${to}`),
      defaultShouldRevalidate,
    } as ShouldRevalidateFunctionArgs)
  }

  it("keeps a page's answer while the page changes its search parameters", () => {
    expect(revalidates('/SearchV2:default', '/SearchV2:default?query=x')).toBe(
      false,
    )
  })

  it("keeps a page's answer while its view moves to another token", () => {
    expect(
      revalidates('/TrustCenter:Cookies', '/TrustCenter:PrivacyPolicy'),
    ).toBe(false)
  })

  it("leaves any other navigation to React Router's default", () => {
    for (const defaultShouldRevalidate of [true, false]) {
      expect(
        revalidates('/SearchV2:default', '/Trash:0', defaultShouldRevalidate),
      ).toBe(defaultShouldRevalidate)
      // A place that redirects answers each token on its own
      expect(
        revalidates(
          '/Profile:v/projects',
          '/Profile:v/settings',
          defaultShouldRevalidate,
        ),
      ).toBe(defaultShouldRevalidate)
      // So does a place with no view
      expect(
        revalidates('/Governance:1', '/Governance:2', defaultShouldRevalidate),
      ).toBe(defaultShouldRevalidate)
    }
  })

  it('gives a view the token it moves to without asking the loader again', async () => {
    mockSignedOut()
    server.use(
      http.get(
        'https://cdn.jsdelivr.net/gh/Sage-Bionetworks/Sage-Governance-Documents@:tag/:file',
        ({ params }) => HttpResponse.text(`# The document in ${params.file}`),
      ),
    )
    const router = createMemoryRouter(
      [
        {
          Component: Root,
          loader: rootLoader,
          children: [
            {
              path: '*',
              Component: PlacePage,
              loader: placeLoader,
              shouldRevalidate: placeShouldRevalidate,
            },
          ],
        },
      ],
      { initialEntries: ['/TrustCenter:Cookies'] },
    )
    render(<RouterProvider router={router} />)
    expect(await screen.findByText('The document in cookies.md')).toBeVisible()

    await router.navigate('/TrustCenter:PrivacyPolicy')

    expect(await screen.findByText('The document in privacy.md')).toBeVisible()
  })

  // These pages keep what the user opened or typed while their filters follow the URL
  it.each([
    [
      'ACT',
      'state=SUBMITTED',
      'state=APPROVED',
      PROFILE_VALIDATION_SUBMISSIONS_TITLE,
    ],
    [
      'ACTDataAccessSubmissions',
      `AR_ID=${mockToUAccessRequirement.id}`,
      `AR_ID=${mockToUAccessRequirement.id}&STATE=APPROVED`,
      getWrongTypeText(mockToUAccessRequirement.concreteType),
    ],
    [
      'ACTAccessApprovals',
      `AR_ID=${mockToUAccessRequirement.id}`,
      `AR_ID=${mockToUAccessRequirement.id}&ACCESSOR_USER_ID=${MOCK_USER_ID}`,
      REVIEW_CURRENT_ACCESS_TITLE,
    ],
  ] as const)(
    'keeps the %s page mounted when its token changes',
    async (prefix, fromToken, toToken, text) => {
      mockSignedIn()
      const router = createMemoryRouter(
        [
          {
            Component: Root,
            loader: rootLoader,
            children: [
              {
                path: '*',
                Component: PlacePage,
                loader: placeLoader,
                shouldRevalidate: placeShouldRevalidate,
              },
            ],
          },
        ],
        { initialEntries: [getPlacePath(prefix, fromToken)] },
      )
      render(<RouterProvider router={router} />)
      const shown = await screen.findByText(text, undefined, PAGE_LOAD_WAIT)

      await act(() => router.navigate(getPlacePath(prefix, toToken)))

      // A remounted page would replace its elements, dropping their state
      expect(screen.getByText(text)).toBe(shown)
    },
    2 * PAGE_LOAD_WAIT.timeout,
  )

  it('forwards a SynapseWebClient alias', async () => {
    const response = await loadPlace('/Governance:0')
    if (!(response instanceof Response)) {
      throw new Error('Expected a redirect')
    }
    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('/Home:0')
  })

  it('shows an error page when a page fails to load', async () => {
    render(<App initialEntries={['/broken']} />)

    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeVisible()
    expect(screen.getByText('The page failed to load')).toBeVisible()
  })
})

describe('Layout', () => {
  /** The document for `path` on `host`; without a host, the document of a request whose root loader failed */
  function renderDocument(
    path: string,
    nonce?: string,
    host: string | null = 'www.synapse.org',
  ) {
    const Document = createRoutesStub([
      {
        id: 'root',
        Component: () => (
          <Layout>
            <Outlet />
          </Layout>
        ),
        children: [
          { path: '*', handle: shellHandle, Component: () => null },
          { path: '/bare', Component: () => null },
          {
            path: '/described',
            Component: () => null,
            meta: () => [
              { title: 'A described page' },
              { 'script:ld+json': { '@type': 'Dataset' } },
            ],
          },
        ],
      },
    ])
    // What the root loader answered for the document's request
    const loaderData = host
      ? {
          root: rootLoader({
            request: new Request(`https://${host}${path}`),
          } as LoaderFunctionArgs),
        }
      : {}
    return renderToString(
      <NonceProvider value={nonce}>
        <Document initialEntries={[path]} hydrationData={{ loaderData }} />
      </NonceProvider>,
    )
  }

  it("gives every inline script the response's nonce, so the Content Security Policy runs them", () => {
    const document = new DOMParser().parseFromString(
      renderDocument('/bare', 'abc123'),
      'text/html',
    )
    const scripts = [...document.querySelectorAll('script')]
    expect(scripts).not.toHaveLength(0)
    for (const script of scripts) {
      expect(script.getAttribute('nonce')).toBe('abc123')
    }
  })

  it('makes room for the nav drawer on the whole document when the page shows it', () => {
    expect(renderDocument('/shell')).toMatch(
      /<body class="SynapseNavDrawerIsShowing"/,
    )
  })

  it('leaves the document alone when the page shows no nav drawer', () => {
    expect(renderDocument('/bare')).not.toContain('SynapseNavDrawerIsShowing')
    expect(renderDocument('/Plans:0')).not.toContain(
      'SynapseNavDrawerIsShowing',
    )
  })

  it("renders the page's meta descriptors in the document head", () => {
    const { head } = new DOMParser().parseFromString(
      renderDocument('/described'),
      'text/html',
    )

    expect(head.querySelector('title')?.textContent).toBe('A described page')
    expect(
      JSON.parse(
        head.querySelector('script[type="application/ld+json"]')?.textContent ??
          'null',
      ),
    ).toEqual({ '@type': 'Dataset' })
  })

  /** Runs the document's head scripts in a window whose URL is `url`, a path with its query and hash */
  function runDocumentScripts(url: string, host?: string | null) {
    const document = new DOMParser().parseFromString(
      renderDocument('/bare', undefined, host),
      'text/html',
    )
    // Joined rather than resolved: a path starting with `//` would resolve to another host
    const { pathname, search, hash } = new URL(`https://www.synapse.org${url}`)
    const historyState = { idx: 0 }
    const window = {
      location: { pathname, search, hash, replace: vi.fn() },
      history: { state: historyState, replaceState: vi.fn() },
      SRC_OVERRIDE_ENDPOINT_CONFIG: undefined,
    }
    // The head's scripts run before the app loads
    for (const script of document.head.querySelectorAll('script')) {
      runInNewContext(script.textContent, { window })
    }
    return { window, historyState }
  }

  it('moves a legacy #! URL to its path before the app loads', () => {
    const { window } = runDocumentScripts('/#!Synapse:syn123/wiki/4')
    expect(window.location.replace).toHaveBeenCalledWith(
      '/Synapse:syn123/wiki/4',
    )
    expect(window.history.replaceState).not.toHaveBeenCalled()
  })

  it('leaves a page hash alone', () => {
    const { window } = runDocumentScripts('/Synapse:syn123/tables/#query/abc')
    expect(window.location.replace).not.toHaveBeenCalled()
    expect(window.history.replaceState).not.toHaveBeenCalled()
  })

  it('shows the path the server answered for a path with doubled slashes, keeping its query and hash, before the app loads', () => {
    const { window, historyState } = runDocumentScripts(
      '//Synapse:syn123//tables/?a=b//c#query/x//y',
    )
    expect(window.history.replaceState).toHaveBeenCalledWith(
      historyState,
      '',
      '/Synapse:syn123/tables/?a=b//c#query/x//y',
    )
    expect(window.location.replace).not.toHaveBeenCalled()
  })

  it('leaves a path without doubled slashes alone', () => {
    const { window } = runDocumentScripts('/Team:123?a=b//c')
    expect(window.history.replaceState).not.toHaveBeenCalled()
  })

  it.each([
    [
      'staging.synapse.org',
      {
        REPO: 'https://repo-staging.prod.sagebase.org',
        PORTAL: 'https://staging.synapse.org/',
      },
    ],
    [
      'www.synapse.org',
      {
        REPO: 'https://repo-prod.prod.sagebase.org',
        PORTAL: 'https://www.synapse.org/',
      },
    ],
  ])(
    'points synapse-react-client at the stack of %s before the app loads',
    (host, stack) => {
      expect(
        runDocumentScripts('/', host).window.SRC_OVERRIDE_ENDPOINT_CONFIG,
      ).toEqual(stack)
    },
  )

  it('leaves synapse-react-client on production when the root loader has no answer', () => {
    const { window } = runDocumentScripts('/#!Home:0', null)
    expect(window.SRC_OVERRIDE_ENDPOINT_CONFIG).toBeUndefined()
    // The rest of the head script still runs
    expect(window.location.replace).toHaveBeenCalledWith('/Home:0')
  })
})

describe('meta', () => {
  it("keeps SynapseWebClient's site-wide tags, including the search engines' ownership verification", () => {
    expect(rootMeta()).toEqual(
      expect.arrayContaining([
        {
          name: 'google-site-verification',
          content: 'KIO5H8Bg3i0oAEAzTEMK5qIlYJLbd2zogLs_-im4rI0',
        },
        { name: 'msvalidate.01', content: 'E37AC1589F823723B64275D4BC890B1A' },
        { name: 'author', content: 'Sage Bionetworks, info@sagebase.org' },
        {
          property: 'og:logo',
          content: 'https://www.synapse.org/images/synapselogo.png',
        },
        { name: 'twitter:title', content: 'Synapse | Sage Bionetworks' },
        { name: 'twitter:creator', content: '@Sagebio' },
      ]),
    )
  })

  it('shortens the description for link previews as SynapseWebClient did', () => {
    const previewDescriptions = rootMeta().filter(
      descriptor =>
        ('property' in descriptor &&
          descriptor.property === 'og:description') ||
        ('name' in descriptor && descriptor.name === 'twitter:description'),
    )
    expect(previewDescriptions).toHaveLength(2)
    for (const descriptor of previewDescriptions) {
      expect(descriptor).toMatchObject({
        content: `${SYNAPSE_DESCRIPTION.substring(0, 197)}...`,
      })
    }
  })
})
