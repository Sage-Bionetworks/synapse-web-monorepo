import { act, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ComponentType, ContextType } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { prerender } from 'react-dom/static'
import {
  createMemoryRouter,
  createStaticHandler,
  createStaticRouter,
  Meta,
  type MetaFunction,
  Outlet,
  RouterProvider,
  StaticRouterProvider,
  UNSAFE_FrameworkContext as FrameworkContext,
} from 'react-router'
import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  MOCK_TEAM_ID,
  mockTeamData,
} from 'synapse-react-client/mocks/team/mockTeam'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import type { PlaceMetadata } from '../placeMetadata'
import Root, { loader as rootLoader, meta as rootMeta } from '../root'
import { SYNAPSE_CROISSANT_TABLE } from '../server/placeMetadata/croissantJsonLd.server'
import { BROWSER_USER_AGENT, CRAWLER_USER_AGENT } from '../test/userAgents'
import PlacePage, {
  loader as placeLoader,
  meta as placeMeta,
} from './PlacePage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PLACE_ROUTE_ID = 'place'

const routes = [
  {
    id: 'root',
    Component: Root,
    loader: rootLoader,
    children: [
      {
        id: PLACE_ROUTE_ID,
        path: '*',
        Component: PlacePage,
        loader: placeLoader,
      },
    ],
  },
]

// The app's document renders the routes' meta exports in its head; this renders them the same way
const ROUTE_MODULES: Record<
  string,
  { default: ComponentType; meta: MetaFunction }
> = {
  root: { default: Root, meta: rootMeta },
  [PLACE_ROUTE_ID]: {
    default: PlacePage,
    meta: placeMeta as unknown as MetaFunction,
  },
}
const FRAMEWORK_CONTEXT = {
  routeModules: ROUTE_MODULES,
  manifest: { routes: {} },
  future: {},
  isSpaMode: false,
  ssr: true,
} as unknown as ContextType<typeof FrameworkContext>
const documentRoutes = [
  {
    id: 'document',
    Component: () => (
      <>
        <Meta />
        <Outlet />
      </>
    ),
    children: routes,
  },
]

// Fizz and react-dom/client share every context object in one test process, and Fizz leaves its renderer on each
// context it provided, so react-dom/client reports these in development; a server and a browser never share them.
const SHARED_CONTEXT_WARNING =
  'Detected multiple renderers concurrently rendering the same context provider. This is currently unsupported.'

/** The server's render of a page, before the browser runs it, and the router state the browser hydrates with. */
async function renderOnServer(
  path: string,
  headers?: HeadersInit,
  { withHead = false } = {},
) {
  const { query, dataRoutes } = createStaticHandler(
    withHead ? documentRoutes : routes,
  )
  const context = await query(
    new Request(`https://www.synapse.org${path}`, { headers }),
  )
  if (context instanceof Response) {
    throw new TypeError('Expected the page, not a redirect')
  }
  const page = (
    <StaticRouterProvider
      router={createStaticRouter(dataRoutes, context)}
      context={context}
      hydrate={false}
    />
  )
  // Unlike renderToString, a prerender waits for lazy views instead of sending their fallback
  const { prelude } = await prerender(
    withHead ? (
      <FrameworkContext.Provider value={FRAMEWORK_CONTEXT}>
        {page}
      </FrameworkContext.Provider>
    ) : (
      page
    ),
  )
  return { context, html: await new Response(prelude).text() }
}

/**
 * Hydrates the server's render of `path` as the browser would, from the state the server rendered, and returns what
 * React reported: recoverable (hydration) errors and console errors.
 */
async function renderThenHydrate(path: string, headers?: HeadersInit) {
  const consoleErrors: unknown[][] = []
  const consoleError = vi
    .spyOn(console, 'error')
    .mockImplementation((...args: unknown[]) => {
      if (args[0] !== SHARED_CONTEXT_WARNING) {
        consoleErrors.push(args)
      }
    })
  const { context, html } = await renderOnServer(path, headers)
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  const serverSummary = within(container)
    .getByRole('heading', { level: 1 })
    .parentElement!.cloneNode(true) as HTMLElement

  const onRecoverableError = vi.fn()
  const root = hydrateRoot(
    container,
    <RouterProvider
      router={createMemoryRouter(routes, {
        initialEntries: [path],
        hydrationData: { loaderData: context.loaderData },
      })}
    />,
    { onRecoverableError },
  )
  await act(async () => {})
  act(() => root.unmount())
  container.remove()
  consoleError.mockRestore()
  const placeData = context.loaderData[PLACE_ROUTE_ID] as {
    metadata: PlaceMetadata | null
  }
  return { serverSummary, placeData, onRecoverableError, consoleErrors }
}

/** A dataset that the Croissant table lists, with its Croissant file in S3 */
function mockCroissantDataset(datasetId: string, jsonLd: object) {
  const fileUrl = `https://croissant.s3.amazonaws.com/${datasetId}.json`
  const jobId = 'croissant-index'
  server.use(
    http.post(`${REPO}/repo/v1/entity/${datasetId}/bundle2`, () =>
      HttpResponse.json({
        entity: {
          concreteType: 'org.sagebionetworks.repo.model.table.Dataset',
          id: datasetId,
          name: 'Cohort',
        },
      }),
    ),
    http.get(`${REPO}/repo/v1/entity/${datasetId}/wiki`, () =>
      HttpResponse.json({ reason: 'No wiki' }, { status: 404 }),
    ),
    http.get(`${REPO}/repo/v1/entity/${datasetId}/version`, () =>
      HttpResponse.json({ results: [] }),
    ),
    http.post(`${REPO}/repo/v1/entity/children`, () =>
      HttpResponse.json({ page: [] }),
    ),
    http.post(
      `${REPO}/repo/v1/entity/${SYNAPSE_CROISSANT_TABLE.tableId}/table/query/async/start`,
      () => HttpResponse.json({ token: jobId }, { status: 201 }),
    ),
    http.get(`${REPO}/repo/v1/asynchronous/job/${jobId}`, () =>
      HttpResponse.json({
        jobId,
        jobState: 'COMPLETE',
        responseBody: {
          concreteType:
            'org.sagebionetworks.repo.model.table.QueryResultBundle',
          queryResult: {
            concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
            queryResults: {
              headers: [
                { name: 'dataset' },
                { name: SYNAPSE_CROISSANT_TABLE.fileUrlColumn },
              ],
              rows: [{ values: [datasetId, fileUrl] }],
            },
          },
        },
      }),
    ),
    http.get(fileUrl, () => HttpResponse.text(JSON.stringify(jsonLd))),
  )
}

/** The JSON-LD scripts a page's HTML holds */
function getJsonLdScripts(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  return Array.from(
    container.querySelectorAll('script[type="application/ld+json"]'),
    script => JSON.parse(script.textContent ?? '') as unknown,
  )
}

describe('PlacePage on the server, then in the browser', () => {
  it('leaves the view out of the server render, which has no session', async () => {
    // An open page whose view renders without any request
    const { context, html } = await renderOnServer('/TrustCenter:Unknown')

    expect(context.statusCode).toBe(200)
    expect(html).not.toContain('Unrecognized document key')
  })

  it("renders the place's summary on the server, and the browser hydrates it without a mismatch", async () => {
    const { serverSummary, onRecoverableError, consoleErrors } =
      await renderThenHydrate(`/Team:${MOCK_TEAM_ID}`)

    expect(
      within(serverSummary).getByRole('heading', { level: 1 }),
    ).toHaveTextContent(getTeamPageTitle(mockTeamData.name!))
    expect(serverSummary).toHaveTextContent(mockTeamData.description!)
    expect(within(serverSummary).queryAllByRole('link')).toEqual([])
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(consoleErrors).toEqual([])
  })

  it("renders a crawler the place's links, and the browser hydrates them without a mismatch", async () => {
    const { serverSummary, placeData, onRecoverableError, consoleErrors } =
      await renderThenHydrate(`/Team:${MOCK_TEAM_ID}`, {
        'User-Agent': CRAWLER_USER_AGENT,
      })
    const links = placeData.metadata?.summary?.links ?? []

    expect(links.length).toBeGreaterThan(0)
    for (const { href, label } of links) {
      expect(
        within(serverSummary).getByRole('link', { name: label }),
      ).toHaveAttribute('href', href)
    }
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(consoleErrors).toEqual([])
  })

  it.each([
    ['a crawler', CRAWLER_USER_AGENT, true],
    ['a browser', BROWSER_USER_AGENT, false],
  ])(
    "renders %s the dataset's Croissant JSON-LD in the page's head only if it is a crawler",
    async (_asker, userAgent, hasJsonLd) => {
      const datasetId = 'syn5200'
      const jsonLd = { '@type': 'sc:Dataset', name: 'A croissant dataset' }
      mockCroissantDataset(datasetId, jsonLd)

      const { html } = await renderOnServer(
        `/Synapse:${datasetId}`,
        { 'User-Agent': userAgent },
        { withHead: true },
      )

      expect(getJsonLdScripts(html)).toEqual(hasJsonLd ? [jsonLd] : [])
    },
  )
})
