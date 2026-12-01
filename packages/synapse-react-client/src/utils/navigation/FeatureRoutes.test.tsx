import { createTestRouter } from '@/testutils/RouterTestUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { act } from 'react'
import { RouteObject, RouterProvider, useRoutes } from 'react-router'
import { FeatureLink, featureRoutes, useFeatureNavigate } from './FeatureRoutes'

const BASE_PATH = '/Feature:x'

function Home() {
  const navigate = useFeatureNavigate()
  return (
    <div>
      <h2>Home page</h2>
      <FeatureLink to="/items/1">Go item</FeatureLink>
      <FeatureLink to="/broken">Go broken</FeatureLink>
      <button onClick={() => void navigate('/items/2')}>Open item 2</button>
    </div>
  )
}

function Item() {
  return (
    <div>
      <h2>Item page</h2>
      {/* From a nested route, the feature's root is still the base path. */}
      <FeatureLink to="/">Go home</FeatureLink>
    </div>
  )
}

function Broken(): never {
  throw new Error('Route exploded')
}

const routes = featureRoutes([
  { index: true, element: <Home /> },
  { path: 'items/:id', element: <Item /> },
  { path: 'broken', element: <Broken /> },
])

/** Mounts the routes inside another route's element, as SWC does where GWT shows a feature. */
function DescendantRoutes() {
  return useRoutes([{ path: BASE_PATH, children: routes }])
}

const hosts: [string, RouteObject[], string][] = [
  ['in the host router', routes, BASE_PATH],
  ['inside another route', [{ path: '*', element: <DescendantRoutes /> }], '/'],
]

describe('featureRoutes', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe.each(hosts)('mounted %s', (_, hostRoutes, basePath) => {
    function renderFeature(initialPath = BASE_PATH) {
      const router = createTestRouter(hostRoutes, { basePath, initialPath })
      render(<RouterProvider router={router} />, { wrapper: createWrapper() })
      return router
    }

    it('builds links from the path the feature is mounted at', async () => {
      renderFeature()
      expect(
        await screen.findByRole('link', { name: 'Go item' }),
      ).toHaveAttribute('href', `${BASE_PATH}/items/1`)
    })

    it('links to the feature root from a nested route', async () => {
      const router = renderFeature(`${BASE_PATH}/items/1`)
      await userEvent.click(
        await screen.findByRole('link', { name: 'Go home' }),
      )
      expect(await screen.findByText('Home page')).toBeInTheDocument()
      expect(router.state.location.pathname).toBe(BASE_PATH)
    })

    it('navigates inside the feature with useFeatureNavigate', async () => {
      const router = renderFeature()
      await userEvent.click(
        await screen.findByRole('button', { name: 'Open item 2' }),
      )
      expect(await screen.findByText('Item page')).toBeInTheDocument()
      expect(router.state.location.pathname).toBe(`${BASE_PATH}/items/2`)
    })

    it('shows the error page when a route throws, and recovers on leaving it', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const router = renderFeature(`${BASE_PATH}/broken`)
      expect(
        (await screen.findAllByText(/Route exploded/))[0],
      ).toBeInTheDocument()
      await act(() => router.navigate(BASE_PATH))
      expect(await screen.findByText('Home page')).toBeInTheDocument()
    })
  })

  it('builds links without a double slash when mounted at the root', async () => {
    const router = createTestRouter(routes)
    render(<RouterProvider router={router} />, { wrapper: createWrapper() })
    expect(
      await screen.findByRole('link', { name: 'Go item' }),
    ).toHaveAttribute('href', '/items/1')
  })
})
