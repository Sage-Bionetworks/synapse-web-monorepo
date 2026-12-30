// @vitest-environment node
import {
  createRequestHandler,
  type EntryContext,
  type ServerBuild,
  useLoaderData,
} from 'react-router'
import {
  BackendDestinationEnum,
  getEndpoint,
  STACK_MAP,
} from 'synapse-react-client/utils/functions/getEndpoint'
import * as entryServer from './entry.server'

const { default: handleRequest } = entryServer

const STAGING_REPO = STACK_MAP.staging.REPO
const DEV_REPO = STACK_MAP.development.REPO
/** An app on this machine, as the E2E tests serve it with the stack override */
const LOCAL_APP_ORIGIN = 'http://127.0.0.1:8889'

/**
 * A build that renders, with this entry, a page showing the repository its loader called and the one its render calls.
 * Each loader waits until `concurrentRequests` requests are in flight, so their work interleaves.
 */
function createPageBuild(concurrentRequests: number): ServerBuild {
  let inFlight = 0
  const allInFlight = Promise.withResolvers<void>()
  async function loader() {
    inFlight += 1
    if (inFlight === concurrentRequests) {
      allInFlight.resolve()
    }
    await allInFlight.promise
    return { loaderRepo: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT) }
  }
  function Page() {
    const { loaderRepo } = useLoaderData<typeof loader>()
    return (
      <p>{`loader ${loaderRepo}, render ${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}`}</p>
    )
  }
  const routeManifest = {
    id: 'root',
    path: '*',
    module: '',
    hasLoader: true,
    hasAction: false,
    hasClientLoader: false,
    hasClientAction: false,
    hasClientMiddleware: false,
    hasErrorBoundary: false,
  }
  return {
    entry: { module: entryServer },
    routes: {
      root: { id: 'root', path: '*', module: { default: Page, loader } },
    },
    assets: {
      routes: { root: routeManifest },
      entry: { module: '', imports: [] },
      url: '',
      version: '',
    },
    publicPath: '/',
    assetsBuildDirectory: '',
    basename: '/',
    future: {},
    ssr: true,
    isSpaMode: false,
    prerender: [],
    routeDiscovery: { mode: 'lazy', manifestPath: '/__manifest' },
  } as unknown as ServerBuild
}

function getConnectSources(response: Response): string[] {
  return (
    response.headers
      .get('Content-Security-Policy')
      ?.split('; ')
      .find(directive => directive.startsWith('connect-src '))
      ?.split(' ')
      .slice(1) ?? []
  )
}

describe('handleRequest', () => {
  beforeEach(() => {
    // The development server sends no policy
    vi.stubEnv('DEV', false)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('sends the security headers on documents', async () => {
    const response = await handleRequest(
      new Request('https://www.synapse.org/Home:0', { method: 'HEAD' }),
      200,
      new Headers(),
      {} as EntryContext,
    )

    expect(response.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains; preload',
    )
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('serves concurrent requests for different hosts each from its own stack', async () => {
    const handle = createRequestHandler(createPageBuild(2), 'production')

    const [staging, dev] = await Promise.all([
      handle(new Request('https://staging.synapse.org/Home:0')),
      handle(new Request('https://dev.synapse.org/Home:0')),
    ])

    expect(staging.status).toBe(200)
    expect(await staging.text()).toContain(
      `loader ${STAGING_REPO}, render ${STAGING_REPO}`,
    )
    expect(getConnectSources(staging)).toContain(STAGING_REPO)
    expect(getConnectSources(staging)).not.toContain(DEV_REPO)

    expect(dev.status).toBe(200)
    expect(await dev.text()).toContain(`loader ${DEV_REPO}, render ${DEV_REPO}`)
    expect(getConnectSources(dev)).toContain(DEV_REPO)
    expect(getConnectSources(dev)).not.toContain(STAGING_REPO)

    // Outside a request, synapse-react-client calls production
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.production.REPO,
    )
  })

  it('serves every host, a synapse.org one too, from the stack the environment overrides it with', async () => {
    vi.stubEnv('SYNAPSE_REPO_ENDPOINT', DEV_REPO)
    vi.stubEnv('SYNAPSE_PORTAL_ENDPOINT', `${LOCAL_APP_ORIGIN}/`)
    const handle = createRequestHandler(createPageBuild(2), 'production')

    const responses = await Promise.all([
      handle(new Request(`${LOCAL_APP_ORIGIN}/Home:0`)),
      handle(new Request('https://staging.synapse.org/Home:0')),
    ])

    for (const response of responses) {
      expect(response.status).toBe(200)
      expect(await response.text()).toContain(
        `loader ${DEV_REPO}, render ${DEV_REPO}`,
      )
      expect(getConnectSources(response)).toEqual(
        expect.arrayContaining([DEV_REPO, LOCAL_APP_ORIGIN]),
      )
      expect(getConnectSources(response)).not.toContain(STAGING_REPO)
    }
  })
})
