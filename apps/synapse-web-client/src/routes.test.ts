// @vitest-environment node
import type { RouteConfigEntry } from '@react-router/dev/routes'
import { http, HttpResponse } from 'msw'
import {
  createStaticHandler,
  type RouteObject,
  type StaticHandler,
} from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { SYNAPSE_TITLE } from './placeMetadata'
import routes from './routes'

const ORIGIN = 'https://www.synapse.org'
const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
// Importing every route module (the pages pull in synapse-react-client) can take many seconds in a full suite run
const ROUTE_MODULES_LOAD_TIMEOUT_MS = 60_000

type RouteModule = {
  loader?: RouteObject['loader']
  action?: RouteObject['action']
}

// Every module routes.ts may name, by its path from src
const ROUTE_MODULES = import.meta.glob<RouteModule>([
  './routes/**/*.ts',
  './layouts/*.tsx',
  './pages/*.tsx',
  '!**/*.test.*',
])

/** The app's route table as React Router builds it from routes.ts: each entry's module, in order, by file */
async function toRouteObjects(
  entries: RouteConfigEntry[],
): Promise<RouteObject[]> {
  return Promise.all(
    entries.map(async ({ id, file, path, index, children }) => {
      const loadModule = ROUTE_MODULES[`./${file}`]
      if (!loadModule) {
        throw new Error(`routes.ts names a module that doesn't exist: ${file}`)
      }
      const module = await loadModule()
      const route = {
        id: id ?? file,
        path,
        loader: module.loader,
        action: module.action,
      }
      return index
        ? { ...route, index: true }
        : { ...route, children: await toRouteObjects(children ?? []) }
    }),
  )
}

describe('routes', () => {
  let handler: StaticHandler

  beforeAll(async () => {
    // React Router mounts routes.ts under the root route (root.tsx), whose path is the site root
    handler = createStaticHandler([
      { id: 'root', path: '', children: await toRouteObjects(routes) },
    ])
  }, ROUTE_MODULES_LOAD_TIMEOUT_MS)

  beforeEach(() => {
    vi.stubEnv('SYNAPSE_STACK', '')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  async function get(path: string): Promise<Response> {
    return (await handler.queryRoute(
      new Request(`${ORIGIN}${path}`),
    )) as Response
  }

  it('answers a CORS preflight to a /Portal route', async () => {
    const response = (await handler.queryRoute(
      new Request(`${ORIGIN}/Portal/log`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://nf.synapse.org',
          'Access-Control-Request-Method': 'POST',
        },
      }),
    )) as Response

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain(
      'POST',
    )
  })

  // The same log record: the client log accepts it, the CSP report endpoint rejects its content type
  it.each([
    ['/Portal/log', 204, 1],
    ['/Portal/csp-report', 400, 0],
  ])(
    'answers a JSON log record POSTed to %s with %i',
    async (path, status, loggedLines) => {
      const consoleLog = vi
        .spyOn(console, 'log')
        .mockImplementation(() => undefined)
      try {
        const response = (await handler.queryRoute(
          new Request(`${ORIGIN}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventName: 'swc.uncaught_error' }),
          }),
          { requestContext: { clientAddress: '1.2.3.4' } },
        )) as Response

        expect(response.status).toBe(status)
        expect(consoleLog).toHaveBeenCalledTimes(loggedLines)
      } finally {
        consoleLog.mockRestore()
      }
    },
  )

  // Each answer comes only from the module routes.ts should bind to the path
  it.each([
    ['/Portal/featureflags', 200, '{}'],
    ['/Portal/sessioncookie', 401, 'token unavailable'],
    ['/Portal/filehandleassociation', 400, 'fileHandleId is required'],
    ['/Portal/filehandle', 404, 'No file named'],
    ['/robots.txt', 200, 'User-agent: *\nDisallow:\n'],
    ['/healthz', 200, 'ok'],
  ])('answers GET %s from its module: %i %j', async (path, status, body) => {
    const response = await get(path)

    expect(response.status).toBe(status)
    expect(await response.text()).toBe(body)
  })

  it('answers an unknown alias at /Portal/aliasredirector with the app page, 404', async () => {
    server.use(
      http.post(`${REPO}/repo/v1/userGroupHeaders/aliases`, () =>
        HttpResponse.json({ list: [] }),
      ),
    )

    const context = await handler.query(
      new Request(`${ORIGIN}/Portal/aliasredirector?alias=nobody`),
    )

    expect(context).not.toBeInstanceOf(Response)
    const { statusCode, matches } = context as Exclude<typeof context, Response>
    expect(statusCode).toBe(404)
    expect(matches.map(match => match.route.id)).toEqual([
      'root',
      'layouts/AppShell.tsx',
      'pages/AliasRedirectorPage.tsx',
    ])
  })

  it('answers the site root with the place page, 200, as the home page', async () => {
    const context = await handler.query(
      new Request(`${ORIGIN}/`, {
        headers: { 'User-Agent': 'Googlebot/2.1' },
      }),
    )

    expect(context).not.toBeInstanceOf(Response)
    const { statusCode, matches, loaderData } = context as Exclude<
      typeof context,
      Response
    >
    expect(statusCode).toBe(200)
    const placeRoute = matches.at(-1)!.route
    expect(matches.map(match => match.route.id)).toEqual([
      'root',
      'layouts/AppShell.tsx',
      placeRoute.id,
    ])
    expect(placeRoute.loader).toBe(
      (await ROUTE_MODULES['./pages/PlacePage.tsx']()).loader,
    )
    // A crawler gets the home page's summary
    expect(loaderData[placeRoute.id]).toMatchObject({
      metadata: { summary: { heading: SYNAPSE_TITLE } },
      pageUrl: `${ORIGIN}/`,
    })
  })
})
