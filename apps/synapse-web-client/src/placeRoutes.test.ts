import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import {
  getPlacePath,
  PLACE_PREFIXES,
  PlacePrefix,
} from 'synapse-react-client/utils/places/PlaceUrl'
import {
  ONE_SAGE_ACCOUNT_SETTINGS_PATH,
  ONE_SAGE_APPID_QUERY_PARAM_KEY,
  ONE_SAGE_PERSONAL_ACCESS_TOKENS_PATH,
  ONE_SAGE_PRODUCTION_URL,
  ONE_SAGE_REGISTER_PATH,
  ONE_SAGE_RESET_PASSWORD_PATH,
  ONE_SAGE_STAGING_URL,
} from 'synapse-react-client/utils/SynapseConstants'
import { findPlaceView, getPlaceRedirect, PLACE_ROUTES } from './placeRoutes'

const PRODUCTION = 'https://www.synapse.org'
const STAGING = 'https://staging.synapse.org'

function redirectFrom(path: string, origin = PRODUCTION) {
  return getPlaceRedirect({
    url: new URL(`${origin}${path}`),
    repoEndpoint:
      origin === STAGING ? STACK_MAP.staging.REPO : STACK_MAP.production.REPO,
  })
}

function oneSageUrl(
  path: string,
  search: Record<string, string> = {},
  { site = ONE_SAGE_PRODUCTION_URL, appId = 'synapse.org' } = {},
) {
  const url = new URL(path, site)
  url.searchParams.append(ONE_SAGE_APPID_QUERY_PARAM_KEY, appId)
  for (const [key, value] of Object.entries(search)) {
    url.searchParams.append(key, value)
  }
  return url.toString()
}

/** The places SynapseWebClient only forwarded, whatever their token. */
const REDIRECTING_PLACES: Partial<Record<PlacePrefix, true>> = {
  PasswordReset: true,
  RegisterAccount: true,
  Governance: true,
  PersonalAccessTokens: true,
  TwoFactorAuth: true,
  Search: true,
  PasswordResetSignedToken: true,
}

/** The places SynapseWebClient showed without asking the user to sign in (AppActivityMapper.openAccessPlaces). */
const OPEN_PLACES: Partial<Record<PlacePrefix, true>> = {
  Home: true,
  Error: true,
  LoginPlace: true,
  PasswordReset: true,
  RegisterAccount: true,
  Synapse: true,
  Wiki: true,
  ComingSoon: true,
  Governance: true,
  Challenges: true,
  Help: true,
  SearchV2: true,
  Search: true,
  Team: true,
  Map: true,
  TeamSearch: true,
  PeopleSearch: true,
  Profile: true,
  StandaloneWiki: true,
  SignedToken: true,
  PasswordResetSignedToken: true,
  SynapseForum: true,
  EmailInvitation: true,
  AccessRequirements: true,
  AccessRequirement: true,
  TrustCenter: true,
  Plans: true,
  DataCatalog: true,
}

/** The places SynapseWebClient showed without the navigation drawer. */
const PLACES_WITHOUT_NAV_DRAWER: Partial<Record<PlacePrefix, true>> = {
  Home: true,
  LoginPlace: true,
  Plans: true,
}

describe('PLACE_ROUTES', () => {
  const placesWithViews = PLACE_PREFIXES.filter(
    prefix => PLACE_ROUTES[prefix].view,
  )

  it.each(placesWithViews)(
    'asks for sign-in to show the %s page only where SynapseWebClient did',
    prefix => {
      expect(PLACE_ROUTES[prefix].view?.isOpenToAnyone ?? false).toBe(
        OPEN_PLACES[prefix] ?? false,
      )
    },
  )

  it.each(placesWithViews)(
    'shows the %s page with the nav drawer only where SynapseWebClient did',
    prefix => {
      expect(PLACE_ROUTES[prefix].view?.hidesNavDrawer ?? false).toBe(
        PLACES_WITHOUT_NAV_DRAWER[prefix] ?? false,
      )
    },
  )
})

describe('findPlaceView', () => {
  it('finds the view of a place with its token, still URL-encoded', () => {
    expect(findPlaceView('/Trash:a%20b')).toEqual({
      place: { prefix: 'Trash', token: 'a%20b' },
      view: PLACE_ROUTES.Trash.view,
    })
  })

  it.each([
    ['a place with no view yet', '/Team:3379097'],
    ['an unknown place', '/Unknown:1'],
    ['a path that names no place', '/files'],
  ])('finds no view for %s', (_, path) => {
    expect(findPlaceView(path)).toBeNull()
  })
})

describe('getPlaceRedirect', () => {
  it.each(PLACE_PREFIXES)(
    'answers the %s place as SynapseWebClient did',
    prefix => {
      const destination = redirectFrom(getPlacePath(prefix, 'default'))
      if (REDIRECTING_PLACES[prefix]) {
        expect(destination).not.toBeNull()
      } else {
        expect(destination).toBeNull()
      }
    },
  )

  it('gives no destination to a URL that names no place', () => {
    expect(redirectFrom('/Unknown:1')).toBeNull()
    expect(redirectFrom('/')).toBeNull()
  })

  it("sends SynapseWebClient's start page to the home page", () => {
    expect(redirectFrom('/Portal.html?utm_source=x')).toBe('/?utm_source=x')
  })

  it('sends any Governance place to the default place', () => {
    expect(redirectFrom('/Governance:anything')).toBe('/Home:0')
  })

  it("forwards the server's path aliases", () => {
    expect(redirectFrom('/register')).toBe('/RegisterAccount:0')
    expect(redirectFrom('/mHealth')).toBe('/StandaloneWiki:DigitalHealth')
    expect(redirectFrom('/ampad')).toBe('https://adknowledgeportal.synapse.org')
    expect(redirectFrom('/digitalhealth')).toBe('https://dhealth.synapse.org/')
    expect(redirectFrom('/dream')).toBe('https://dreamchallenges.org/')
  })

  it('opens the entity a team search names, and shows any other team search', () => {
    expect(redirectFrom('/TeamSearch:syn123')).toBe('/Synapse:syn123')
    expect(redirectFrom('/TeamSearch:cancer/start/30')).toBeNull()
  })

  it('opens the entity a legacy search names', () => {
    expect(redirectFrom('/Search:SYN123.4%20')).toBe('/Synapse:syn123.4')
  })

  it('runs any other legacy search as a search for its term', () => {
    function searchedTerms(path: string) {
      const destination = new URL(`${PRODUCTION}${redirectFrom(path)}`)
      expect(destination.pathname).toBe('/SearchV2:default')
      return JSON.parse(destination.searchParams.get('query')!)
    }
    expect(searchedTerms('/Search:cancer+data%3A')).toEqual({
      queryTerm: ['cancer data:'],
    })
    expect(searchedTerms('/Search:syn123+data')).toEqual({
      queryTerm: ['syn123 data'],
    })
    expect(searchedTerms('/Search:100%')).toEqual({ queryTerm: ['100%'] })
  })

  it("carries a password reset email's token over to OneSage", () => {
    expect(redirectFrom('/PasswordResetSignedToken:7b7d')).toBe(
      oneSageUrl(ONE_SAGE_RESET_PASSWORD_PATH, { passwordResetToken: '7b7d' }),
    )
  })

  it('sends account pages to OneSage', () => {
    expect(redirectFrom('/PasswordReset:0')).toBe(
      oneSageUrl(ONE_SAGE_RESET_PASSWORD_PATH),
    )
    expect(redirectFrom('/PersonalAccessTokens:0')).toBe(
      oneSageUrl(ONE_SAGE_PERSONAL_ACCESS_TOKENS_PATH),
    )
    expect(redirectFrom('/TwoFactorAuth:Enroll')).toBe(
      oneSageUrl(ONE_SAGE_ACCOUNT_SETTINGS_PATH),
    )
    expect(redirectFrom('/Profile:v/settings')).toBe(
      oneSageUrl(ONE_SAGE_ACCOUNT_SETTINGS_PATH),
    )
    expect(redirectFrom('/Profile:edit')).toBe(
      oneSageUrl(ONE_SAGE_ACCOUNT_SETTINGS_PATH),
    )
    expect(redirectFrom('/Profile:v/projects')).toBeNull()
    expect(findPlaceView('/Profile:v/projects')).toEqual({
      place: { prefix: 'Profile', token: 'v/projects' },
      view: PLACE_ROUTES.Profile.view,
    })
  })

  it("sends account pages to the OneSage site of the app's stack, naming the app", () => {
    expect(redirectFrom('/PasswordReset:0', STAGING)).toBe(
      oneSageUrl(
        ONE_SAGE_RESET_PASSWORD_PATH,
        {},
        { site: ONE_SAGE_STAGING_URL, appId: 'staging.synapse.org' },
      ),
    )
  })

  it('carries an invitation to register over to OneSage', () => {
    expect(
      redirectFrom(
        '/RegisterAccount:membershipInvtnSignedToken=abc%3D&email=a%40b.org',
      ),
    ).toBe(
      oneSageUrl(ONE_SAGE_REGISTER_PATH, {
        signedToken: 'abc=',
        email: 'a@b.org',
      }),
    )
    expect(redirectFrom('/RegisterAccount:default')).toBe(
      oneSageUrl(ONE_SAGE_REGISTER_PATH),
    )
  })
})
