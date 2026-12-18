import { ComponentType, lazy } from 'react'
import { SYNAPSE_ENTITY_ID_REGEX } from 'synapse-react-client/utils/functions/RegularExpressions'
import {
  getOneSageUrl,
  getSynapseWebClientOneSageAppId,
} from 'synapse-react-client/utils/hooks/useOneSageURL'
import {
  DEFAULT_PLACE_PATH,
  DEFAULT_PLACE_TOKEN,
  findIgnoringCase,
  getPlacePath,
  parseParameterizedPlaceToken,
  parsePlaceUrl,
  PlacePrefix,
  PlaceUrl,
} from 'synapse-react-client/utils/places/PlaceUrl'
import { parseProfilePlaceToken } from 'synapse-react-client/utils/places/ProfilePlaceToken'
import {
  getTeamSearchRedirectPath,
  parseTeamSearchPlaceToken,
} from 'synapse-react-client/utils/places/TeamSearchPlaceToken'
import {
  ONE_SAGE_ACCOUNT_SETTINGS_PATH,
  ONE_SAGE_PERSONAL_ACCESS_TOKENS_PATH,
  ONE_SAGE_REGISTER_PATH,
  ONE_SAGE_RESET_PASSWORD_PATH,
} from 'synapse-react-client/utils/SynapseConstants'
import { decodeQueryComponent } from './decodeQueryComponent'

/** What a redirect needs to know about the request. */
export type PlaceRequest = {
  url: URL
  /** The Synapse backend the app calls, which decides the OneSage site */
  repoEndpoint: string
}

/** What the view of a place receives. */
export type PlaceViewProps = {
  /** The place's token, still URL-encoded */
  token: string
}

/** The page that shows a place. */
export type PlaceView = {
  Component: ComponentType<PlaceViewProps>
  /** SynapseWebClient showed the place to anyone; other views ask the user to sign in first. */
  isOpenToAnyone?: true
  /** SynapseWebClient showed the place without the navigation drawer */
  hidesNavDrawer?: true
  /** The page fills the viewport and scrolls inside itself, so a footer below it would make the document scroll */
  hidesFooter?: true
}

/** Where a place goes instead, or `null` to show the place */
export type PlaceRedirect = (
  token: string,
  request: PlaceRequest,
) => string | null

/** How the app answers a SynapseWebClient place: it redirects, shows a view, or both, showing the view where the redirect gives `null`. */
export type PlaceRoute =
  | { redirect: PlaceRedirect; view?: PlaceView }
  | { redirect?: PlaceRedirect; view: PlaceView }

/** Paths SynapseWebClient's server forwarded to a place or another site. */
const PATH_ALIASES: Record<string, string> = {
  '/register': getPlacePath('RegisterAccount', '0'),
  '/mHealth': getPlacePath('StandaloneWiki', 'DigitalHealth'),
  '/ampad': 'https://adknowledgeportal.synapse.org',
  '/dream': 'https://dreamchallenges.org/',
  '/digitalhealth': 'https://dhealth.synapse.org/',
}

/** The parameters of a `RegisterAccount:` place, and the OneSage registration parameters they become. */
const REGISTER_ACCOUNT_PARAMETERS = {
  membershipInvtnSignedToken: 'signedToken',
  email: 'email',
} as const

function getOneSageRedirect(
  { url, repoEndpoint }: PlaceRequest,
  path: string,
  search?: URLSearchParams,
): string {
  return getOneSageUrl(
    url.hostname,
    repoEndpoint,
    getSynapseWebClientOneSageAppId(url.hostname),
    path,
    search,
  ).toString()
}

function toOneSage(path: string): PlaceRedirect {
  return (_token, request) => getOneSageRedirect(request, path)
}

/** The `LoginPlace:` tokens SynapseWebClient answered with an account page, which is OneSage's now, and that page's path. */
const LOGIN_PLACE_ONE_SAGE_PATHS = {
  username: ONE_SAGE_ACCOUNT_SETTINGS_PATH,
  OpenIDUnknownUser: ONE_SAGE_REGISTER_PATH,
} as const

function getLoginPlaceRedirect(
  token: string,
  request: PlaceRequest,
): string | null {
  const oneSageToken = findIgnoringCase(
    Object.keys(LOGIN_PLACE_ONE_SAGE_PATHS) as Array<
      keyof typeof LOGIN_PLACE_ONE_SAGE_PATHS
    >,
    token,
  )
  return oneSageToken
    ? getOneSageRedirect(request, LOGIN_PLACE_ONE_SAGE_PATHS[oneSageToken])
    : null
}

/** `Account:` tokens that carry no email validation token */
const EMPTY_ACCOUNT_TOKENS = ['', '0', DEFAULT_PLACE_TOKEN]

/** Sends an email validation link to OneSage, which adds the email to the signed-in user's account. */
function getAccountRedirect(token: string, request: PlaceRequest): string {
  if (findIgnoringCase(EMPTY_ACCOUNT_TOKENS, token) !== undefined) {
    return getOneSageRedirect(request, ONE_SAGE_ACCOUNT_SETTINGS_PATH)
  }
  // The token is hex, which needs no decoding
  return getOneSageRedirect(
    request,
    ONE_SAGE_ACCOUNT_SETTINGS_PATH,
    new URLSearchParams({ emailValidationSignedToken: token }),
  )
}

function getLegacySearchRedirect(token: string): string {
  const term = decodeQueryComponent(token)
  const normalizedTerm = term.trim().toLowerCase()
  if (SYNAPSE_ENTITY_ID_REGEX.test(normalizedTerm)) {
    return getPlacePath('Synapse', normalizedTerm)
  }
  const query = new URLSearchParams({
    query: JSON.stringify({ queryTerm: [term] }),
  })
  return `${getPlacePath('SearchV2', 'default')}?${query.toString()}`
}

function getRegisterAccountRedirect(
  token: string,
  request: PlaceRequest,
): string {
  const placeParameters = parseParameterizedPlaceToken(token)
  const search = new URLSearchParams()
  for (const [placeParameter, oneSageParameter] of Object.entries(
    REGISTER_ACCOUNT_PARAMETERS,
  )) {
    const value = placeParameters[placeParameter]
    if (value !== undefined) {
      search.append(oneSageParameter, decodeQueryComponent(value))
    }
  }
  return getOneSageRedirect(request, ONE_SAGE_REGISTER_PATH, search)
}

function getProfileRedirect(
  token: string,
  request: PlaceRequest,
): string | null {
  return parseProfilePlaceToken(token).area === 'settings'
    ? getOneSageRedirect(request, ONE_SAGE_ACCOUNT_SETTINGS_PATH)
    : null
}

/**
 * How the app answers each SynapseWebClient place; every place has a redirect or a view. Places GWT only forwarded
 * redirect as it did, and places whose pages moved to OneSage go there.
 */
export const PLACE_ROUTES: Record<PlacePrefix, PlaceRoute> = {
  Home: {
    view: {
      Component: lazy(() => import('./places/HomePage')),
      isOpenToAnyone: true,
      hidesNavDrawer: true,
    },
  },
  LoginPlace: {
    redirect: getLoginPlaceRedirect,
    view: {
      Component: lazy(() => import('./places/LoginPage')),
      isOpenToAnyone: true,
      hidesNavDrawer: true,
    },
  },
  PasswordReset: { redirect: toOneSage(ONE_SAGE_RESET_PASSWORD_PATH) },
  RegisterAccount: { redirect: getRegisterAccountRedirect },
  Profile: {
    redirect: getProfileRedirect,
    view: {
      Component: lazy(() => import('./places/ProfilePage')),
      isOpenToAnyone: true,
    },
  },
  ComingSoon: { redirect: () => DEFAULT_PLACE_PATH },
  Synapse: {
    view: {
      Component: lazy(() => import('./places/SynapsePlacePage')),
      isOpenToAnyone: true,
    },
  },
  Wiki: {
    view: {
      Component: lazy(() => import('./places/WikiPlacePage')),
      isOpenToAnyone: true,
    },
  },
  Challenges: {
    view: {
      Component: lazy(() => import('./places/ChallengesPage')),
      isOpenToAnyone: true,
    },
  },
  Help: {
    view: {
      Component: lazy(() => import('./places/HelpPage')),
      isOpenToAnyone: true,
    },
  },
  Governance: { redirect: () => DEFAULT_PLACE_PATH },
  Team: {
    view: {
      Component: lazy(() => import('./places/TeamPage')),
      isOpenToAnyone: true,
    },
  },
  Map: {
    view: {
      Component: lazy(() => import('./places/UserMapPage')),
      isOpenToAnyone: true,
    },
  },
  TeamSearch: {
    redirect: token =>
      getTeamSearchRedirectPath(parseTeamSearchPlaceToken(token).searchTerm),
    view: {
      Component: lazy(() => import('./places/TeamSearchPage')),
      isOpenToAnyone: true,
    },
  },
  PeopleSearch: {
    view: {
      Component: lazy(() => import('./places/PeopleSearchPage')),
      isOpenToAnyone: true,
    },
  },
  Quiz: { view: { Component: lazy(() => import('./places/QuizPage')) } },
  Account: { redirect: getAccountRedirect },
  ChangeUsername: { redirect: toOneSage(ONE_SAGE_ACCOUNT_SETTINGS_PATH) },
  Trash: { view: { Component: lazy(() => import('./places/TrashPage')) } },
  StandaloneWiki: {
    view: {
      Component: lazy(() => import('./places/StandaloneWikiPage')),
      isOpenToAnyone: true,
    },
  },
  SignedToken: {
    view: {
      Component: lazy(() => import('./places/SignedTokenPage')),
      isOpenToAnyone: true,
    },
  },
  Error: {
    view: {
      Component: lazy(() => import('./places/ErrorPlacePage')),
      isOpenToAnyone: true,
    },
  },
  ACT: {
    view: { Component: lazy(() => import('./places/ActPage')) },
  },
  SynapseForum: {
    view: {
      Component: lazy(() => import('./places/SynapseForumPage')),
      isOpenToAnyone: true,
    },
  },
  Subscription: {
    view: {
      Component: lazy(() => import('./places/SubscriptionSettingsPage')),
    },
  },
  AccessRequirements: {
    view: {
      Component: lazy(() => import('./places/AccessRequirementsPage')),
      isOpenToAnyone: true,
    },
  },
  AccessRequirement: {
    view: {
      Component: lazy(() => import('./places/AccessRequirementPage')),
      isOpenToAnyone: true,
    },
  },
  ACTDataAccessSubmissions: {
    view: {
      Component: lazy(() => import('./places/ActDataAccessSubmissionsPage')),
    },
  },
  ACTDataAccessSubmissionDashboard: {
    view: {
      Component: lazy(
        () => import('./places/ActDataAccessSubmissionDashboardPage'),
      ),
    },
  },
  ACTAccessApprovals: {
    view: {
      Component: lazy(() => import('./places/ActAccessApprovalsPage')),
    },
  },
  EmailInvitation: {
    view: {
      Component: lazy(() => import('./places/EmailInvitationPage')),
      isOpenToAnyone: true,
    },
  },
  // The token is hex, which needs no decoding
  PasswordResetSignedToken: {
    redirect: (token, request) =>
      getOneSageRedirect(
        request,
        ONE_SAGE_RESET_PASSWORD_PATH,
        new URLSearchParams({ passwordResetToken: token }),
      ),
  },
  DataAccessApprovalToken: {
    view: {
      Component: lazy(() => import('./places/DataAccessApprovalTokenPage')),
    },
  },
  PersonalAccessTokens: {
    redirect: toOneSage(ONE_SAGE_PERSONAL_ACCESS_TOKENS_PATH),
  },
  DownloadCart: {
    // The download list renders its own page header
    view: {
      Component: lazy(
        () =>
          import('synapse-react-client/components/DownloadCart/DownloadCartPage'),
      ),
    },
  },
  DataAccessManagement: {
    view: {
      Component: lazy(() => import('./places/DataAccessManagementPage')),
    },
  },
  RequestHistory: {
    view: { Component: lazy(() => import('./places/RequestHistoryPage')) },
  },
  OAuthClientEditor: {
    view: { Component: lazy(() => import('./places/OAuthClientEditorPage')) },
  },
  TwoFactorAuth: { redirect: toOneSage(ONE_SAGE_ACCOUNT_SETTINGS_PATH) },
  Following: {
    view: { Component: lazy(() => import('./places/FollowingPage')) },
  },
  TrustCenter: {
    view: {
      Component: lazy(() => import('./places/TrustCenterPage')),
      isOpenToAnyone: true,
    },
  },
  Chat: { view: { Component: lazy(() => import('./places/ChatPage')) } },
  Plans: {
    view: {
      Component: lazy(() => import('./places/PlansPage')),
      isOpenToAnyone: true,
      hidesNavDrawer: true,
    },
  },
  DataCatalog: {
    view: {
      Component: lazy(() => import('./places/DataCatalogPage')),
      isOpenToAnyone: true,
    },
  },
  Grid: {
    view: {
      Component: lazy(() => import('./places/GridPage')),
      hidesFooter: true,
    },
  },
  SearchV2: {
    view: {
      Component: lazy(
        () =>
          import('synapse-react-client/components/SynapseSearchPageResults/SynapseSearchPage'),
      ),
      isOpenToAnyone: true,
    },
  },
  Search: { redirect: getLegacySearchRedirect },
  CuratorDashboard: {
    view: { Component: lazy(() => import('./places/CuratorDashboardPage')) },
  },
}

/** Where a request goes instead of showing a page, or `null` if it shows one. */
export function getPlaceRedirect(request: PlaceRequest): string | null {
  const { pathname, search } = request.url
  if (pathname === '/Portal.html') {
    return `/${search}`
  }
  const alias = PATH_ALIASES[pathname]
  if (alias) {
    return alias
  }
  const place = parsePlacePath(pathname)
  if (!place) {
    return null
  }
  return PLACE_ROUTES[place.prefix].redirect?.(place.token, request) ?? null
}

// SynapseWebClient showed the default place at the site root, without changing the URL
const ROOT_PLACE = parsePlaceUrl(DEFAULT_PLACE_PATH)!

/** The place a path names, or `null` if it names none. The site root names the default place. */
export function parsePlacePath(pathname: string): PlaceUrl | null {
  return pathname === '/' ? ROOT_PLACE : parsePlaceUrl(pathname)
}

/** The place a path names and the view that shows it, or `null` if the app has no view for it. */
export function findPlaceView(
  pathname: string,
): { place: PlaceUrl; view: PlaceView } | null {
  const place = parsePlacePath(pathname)
  const view = place && PLACE_ROUTES[place.prefix].view
  return place && view ? { place, view } : null
}
