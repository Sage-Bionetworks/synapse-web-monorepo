import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { prerender } from 'react-dom/static'
import {
  createRoutesStub,
  createStaticHandler,
  createStaticRouter,
  data,
  type LoaderFunctionArgs,
  Outlet,
  StaticRouterProvider,
} from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import Root, { loader as rootLoader } from '../root'
import PlacePage, { ErrorBoundary, loader as placeLoader } from './PlacePage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function loadPlace(path: string) {
  return placeLoader({
    request: new Request(`https://www.synapse.org${path}`),
  } as LoaderFunctionArgs)
}

describe('PlacePage', () => {
  it("shows a view's error in the page, keeping the shell around it", () => {
    const App = createRoutesStub([
      {
        Component: () => (
          <>
            <p>The shell</p>
            <Outlet />
          </>
        ),
        children: [
          {
            path: '*',
            Component: () => {
              throw new Error('The view broke')
            },
            ErrorBoundary,
          },
        ],
      },
    ])
    render(<App initialEntries={['/Trash:0']} />)

    expect(screen.getByText('The view broke')).toBeVisible()
    expect(screen.getByText('The shell')).toBeVisible()
  })

  it('leaves the view out of the server render, which has no session', async () => {
    const { query, dataRoutes } = createStaticHandler([
      {
        Component: Root,
        loader: rootLoader,
        children: [{ path: '*', Component: PlacePage, loader: placeLoader }],
      },
    ])
    // An open page whose view renders without any request
    const context = await query(
      new Request('https://www.synapse.org/TrustCenter:Unknown'),
    )
    if (context instanceof Response) {
      throw new TypeError('Expected the page, not a redirect')
    }

    // Unlike renderToString, a prerender waits for lazy views instead of sending their fallback
    const { prelude } = await prerender(
      <StaticRouterProvider
        router={createStaticRouter(dataRoutes, context)}
        context={context}
        hydrate={false}
      />,
    )
    const html = await new Response(prelude).text()

    expect(context.statusCode).toBe(200)
    expect(html).not.toContain('Unrecognized document key')
  })

  it('sends a path naming a project alias to the project', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/entity/alias/myproject`, () =>
        HttpResponse.json({ id: 'syn123' }),
      ),
    )
    const response = await loadPlace('/myproject')

    if (!(response instanceof Response)) {
      throw new TypeError('Expected a redirect')
    }
    expect(response.headers.get('Location')).toBe('/Synapse:syn123')
  })

  it('answers a path that names no place or alias with HTTP 404', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/entity/alias/noproject`, () =>
        HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
      ),
    )
    expect(await loadPlace('/noproject')).toEqual(data(null, { status: 404 }))
  })
})
