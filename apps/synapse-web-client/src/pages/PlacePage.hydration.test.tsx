import { act, within } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { prerender } from 'react-dom/static'
import {
  createMemoryRouter,
  createStaticHandler,
  createStaticRouter,
  RouterProvider,
  StaticRouterProvider,
} from 'react-router'
import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import 'synapse-react-client/mocks/msw/server'
import {
  MOCK_TEAM_ID,
  mockTeamData,
} from 'synapse-react-client/mocks/team/mockTeam'
import type { PlaceMetadata } from '../placeMetadata'
import Root, { loader as rootLoader } from '../root'
import { CRAWLER_USER_AGENT } from '../test/userAgents'
import PlacePage, { loader as placeLoader } from './PlacePage'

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

// Fizz and react-dom/client share every context object in one test process, and Fizz leaves its renderer on each
// context it provided, so react-dom/client reports these in development; a server and a browser never share them.
const SHARED_CONTEXT_WARNING =
  'Detected multiple renderers concurrently rendering the same context provider. This is currently unsupported.'

/** The server's render of a page, before the browser runs it, and the router state the browser hydrates with. */
async function renderOnServer(path: string, headers?: HeadersInit) {
  const { query, dataRoutes } = createStaticHandler(routes)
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
  const { prelude } = await prerender(page)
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
})
