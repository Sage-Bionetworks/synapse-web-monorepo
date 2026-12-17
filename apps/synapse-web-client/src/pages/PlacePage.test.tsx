import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { prerender } from 'react-dom/static'
import {
  type ClientLoaderFunctionArgs,
  createRoutesStub,
  createStaticHandler,
  createStaticRouter,
  data,
  type LoaderFunctionArgs,
  type MetaArgs,
  type MetaDescriptor,
  Meta,
  type MetaFunction,
  Outlet,
  StaticRouterProvider,
} from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import type { PlaceMetadata } from '../placeMetadata'
import Root, { loader as rootLoader, meta as rootMeta } from '../root'
import PlacePage, {
  clientLoader as placeClientLoader,
  ErrorBoundary,
  loader as placeLoader,
  meta as placeMeta,
} from './PlacePage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function loadPlace(
  path: string,
  headers?: HeadersInit,
  origin = 'https://www.synapse.org',
) {
  return placeLoader({
    request: new Request(`${origin}${path}`, { headers }),
  } as LoaderFunctionArgs)
}

type PlaceLoaderData = {
  metadata: PlaceMetadata | null
  pageUrl: string
  path: string
}

/** The page's meta tags for the loader's answer at a location, over the app's */
function getPageMeta(loaderData: PlaceLoaderData | null, location: string) {
  const url = new URL(`https://www.synapse.org${location}`)
  return placeMeta({
    loaderData,
    location: { pathname: url.pathname, search: url.search },
    matches: [{ meta: rootMeta() }, { meta: undefined }],
  } as unknown as MetaArgs<typeof placeLoader>)
}

/** The values of the tags `key` names: `title`, or a meta tag's name or property */
function findContent(descriptors: MetaDescriptor[], key: string) {
  return descriptors.flatMap(descriptor => {
    if (key === 'title') {
      return 'title' in descriptor ? [descriptor.title] : []
    }
    const names =
      ('name' in descriptor && descriptor.name === key) ||
      ('property' in descriptor && descriptor.property === key)
    return names && 'content' in descriptor ? [descriptor.content] : []
  })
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

  it('answers a place with what the page is about, at its public URL without the query', async () => {
    expect(
      // The request's URL is the public one: the server resolves it from the proxies it trusts
      await loadPlace(
        '/Trash:0?utm_source=x',
        undefined,
        'https://staging.synapse.org',
      ),
    ).toMatchObject({
      metadata: null,
      pageUrl: 'https://staging.synapse.org/Trash:0',
      path: '/Trash:0?utm_source=x',
    })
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

  describe('clientLoader', () => {
    /** A navigation in the browser, whose server loader answers as the server would */
    function loadInBrowser(path: string) {
      const request = new Request(`https://www.synapse.org${path}`)
      const serverLoader = vi.fn(() =>
        placeLoader({ request } as LoaderFunctionArgs),
      )
      const args = {
        request,
        serverLoader,
      } as unknown as ClientLoaderFunctionArgs
      return { answer: placeClientLoader(args), serverLoader }
    }

    it('answers a navigation to a place without asking the server or Synapse', async () => {
      const requests: string[] = []
      const onRequest = ({ request }: { request: Request }) => {
        requests.push(request.url)
      }
      server.events.on('request:start', onRequest)
      // The server would ask Synapse for the team's name
      const { answer, serverLoader } = loadInBrowser('/Team:3001?tab=members')

      expect(await answer).toEqual({
        metadata: null,
        pageUrl: 'https://www.synapse.org/Team:3001',
        path: '/Team:3001?tab=members',
      })
      expect(serverLoader).not.toHaveBeenCalled()
      expect(requests).toEqual([])
      server.events.removeListener('request:start', onRequest)
    })

    it('forwards a SynapseWebClient alias without asking the server', async () => {
      const { answer, serverLoader } = loadInBrowser('/Governance:0')
      const response = await answer

      if (!(response instanceof Response)) {
        throw new TypeError('Expected a redirect')
      }
      expect(response.headers.get('Location')).toBe('/Home:0')
      expect(serverLoader).not.toHaveBeenCalled()
    })

    it("asks the server about a path that names no place, which may be a project's alias", async () => {
      server.use(
        http.get(`${REPO}/repo/v1/entity/alias/browserproject`, () =>
          HttpResponse.json({ id: 'syn456' }),
        ),
      )
      const { answer, serverLoader } = loadInBrowser('/browserproject')
      const response = await answer

      if (!(response instanceof Response)) {
        throw new TypeError('Expected a redirect')
      }
      expect(response.headers.get('Location')).toBe('/Synapse:syn456')
      expect(serverLoader).toHaveBeenCalledOnce()
    })
  })

  describe('meta', () => {
    const pageUrl = 'https://www.synapse.org/Synapse:syn1'
    const longTitle = 'T'.repeat(80)
    const longDescription = 'D'.repeat(400)

    it('renders each tag once in the document, under a layout with no tags of its own', async () => {
      // Earlier renders in this file leave their title in the head
      document.head.replaceChildren()
      const App = createRoutesStub([
        {
          Component: () => (
            <>
              <Meta />
              <Outlet />
            </>
          ),
          meta: rootMeta,
          children: [
            {
              // The app shell, whose route has no meta export
              Component: Outlet,
              children: [
                {
                  path: '*',
                  Component: () => <p>The page</p>,
                  loader: () => ({
                    metadata: { title: 'Project syn1', description: 'About' },
                    pageUrl,
                    path: '/Synapse:syn1',
                  }),
                  meta: placeMeta as MetaFunction,
                },
              ],
            },
          ],
        },
      ])
      render(<App initialEntries={['/Synapse:syn1']} />)
      await screen.findByText('The page')

      expect(
        [...document.querySelectorAll('title')].map(title => title.textContent),
      ).toEqual(['Project syn1'])
      expect(
        document.querySelectorAll('meta[property="og:title"]'),
      ).toHaveLength(1)
      expect(
        document.querySelectorAll('meta[name="twitter:site"]'),
      ).toHaveLength(1)
    })

    it("puts the place's title and descriptions over the app's, with SynapseWebClient's limits for previews", () => {
      const descriptors = getPageMeta(
        {
          metadata: { title: longTitle, description: longDescription },
          pageUrl,
          path: '/Synapse:syn1',
        },
        '/Synapse:syn1',
      )

      expect(findContent(descriptors, 'title')).toEqual([longTitle])
      expect(findContent(descriptors, 'og:title')).toEqual([longTitle])
      expect(findContent(descriptors, 'twitter:title')).toEqual([
        `${'T'.repeat(67)}...`,
      ])
      expect(findContent(descriptors, 'description')).toEqual([
        `${'D'.repeat(297)}...`,
      ])
      for (const key of ['og:description', 'twitter:description']) {
        expect(findContent(descriptors, key)).toEqual([`${'D'.repeat(197)}...`])
      }
      expect(findContent(descriptors, 'og:url')).toEqual([pageUrl])
      // The app's other tags stay
      expect(findContent(descriptors, 'twitter:site')).toEqual(['@Sagebio'])
      expect(findContent(descriptors, 'robots')).toEqual([])
    })

    it("keeps the app's descriptions for a place with only a title", () => {
      const app = rootMeta()
      const descriptors = getPageMeta(
        {
          metadata: { title: 'Searching for: x' },
          pageUrl,
          path: '/SearchV2:default',
        },
        '/SearchV2:default',
      )

      expect(findContent(descriptors, 'title')).toEqual(['Searching for: x'])
      expect(findContent(descriptors, 'description')).toEqual(
        findContent(app, 'description'),
      )
    })

    it('asks crawlers not to index a page whose entity says so', () => {
      const descriptors = getPageMeta(
        {
          metadata: { title: 'Hidden', robots: 'noindex' },
          pageUrl,
          path: '/Synapse:syn1',
        },
        '/Synapse:syn1',
      )

      expect(findContent(descriptors, 'robots')).toEqual(['noindex'])
    })

    it("names the page's URL even when the place has nothing to say about itself", () => {
      const descriptors = getPageMeta(
        { metadata: null, pageUrl, path: '/Synapse:syn1' },
        '/Synapse:syn1',
      )

      expect(findContent(descriptors, 'og:url')).toEqual([pageUrl])
      expect(descriptors).toEqual(expect.arrayContaining(rootMeta()))
    })

    it("uses the app's tags after a navigation that kept the answer for another URL", () => {
      const app = rootMeta()
      for (const descriptors of [
        getPageMeta(
          { metadata: { title: 'syn1' }, pageUrl, path: '/Synapse:syn1' },
          '/Synapse:syn2',
        ),
        getPageMeta(null, '/no/such/place'),
      ]) {
        expect(descriptors).toHaveLength(app.length)
        expect(descriptors).toEqual(expect.arrayContaining(app))
      }
    })
  })
})
