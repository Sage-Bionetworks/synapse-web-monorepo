import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import {
  createMemoryRouter,
  Link,
  RouteObject,
  RouterProvider,
  useLocation,
  useNavigate,
} from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import 'synapse-react-client/mocks/msw/server'
import {
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
  useGlobalIsEditingContext,
} from 'synapse-react-client/utils/context/GlobalIsEditingContext'
import Root, { loader as rootLoader } from '../root'
import HostedRoutes from './HostedRoutes'

const BASENAME = '/Feature:0'

function FeatureHome() {
  const navigate = useNavigate()
  return (
    <>
      <p>Feature home</p>
      <Link to="/Next">Next</Link>
      <button onClick={() => void navigate('?filter=1')}>Filter</button>
      <button onClick={() => void navigate('/Next', { replace: true })}>
        Replace with the next page
      </button>
    </>
  )
}

function NextPage() {
  const navigate = useNavigate()
  return (
    <>
      <p>Next page</p>
      <button onClick={() => void navigate('..')}>Back to the feature</button>
      <button onClick={() => void navigate(-1)}>Go back</button>
    </>
  )
}

function Editor() {
  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => setIsEditing(true), [setIsEditing])
  return (
    <>
      <p>Editor</p>
      <Link to="/Next">Next</Link>
    </>
  )
}

/** A feature whose paths are written from its root, as synapse-react-client's features are. */
const FEATURE_ROUTES: RouteObject[] = [
  { path: '/', element: <FeatureHome /> },
  { path: '/Next', element: <NextPage /> },
  { path: '/Editor', element: <Editor /> },
]

function AppLocation() {
  return <p>The app is at {useLocation().pathname}</p>
}

/** The feature in the app's own root, so its navigations meet the app's unsaved-changes prompt. */
function renderApp(...initialEntries: string[]) {
  const router = createMemoryRouter(
    [
      {
        Component: Root,
        loader: rootLoader,
        children: [
          {
            path: '*',
            Component: () => (
              <>
                <HostedRoutes basename={BASENAME} routes={FEATURE_ROUTES} />
                <AppLocation />
              </>
            ),
          },
        ],
      },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('HostedRoutes', () => {
  it("navigates the app's router to the feature's paths under its basename", async () => {
    renderApp(BASENAME)

    const link = await screen.findByRole('link', { name: 'Next' })
    expect(link).toHaveAttribute('href', `${BASENAME}/Next`)
    await userEvent.click(link)

    expect(await screen.findByText('Next page')).toBeVisible()
    expect(screen.getByText(`The app is at ${BASENAME}/Next`)).toBeVisible()
  })

  it("resolves the feature's relative navigations within it", async () => {
    renderApp(`${BASENAME}/Next`)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Back to the feature' }),
    )

    expect(await screen.findByText('Feature home')).toBeVisible()
    expect(screen.getByText(`The app is at ${BASENAME}`)).toBeVisible()
  })

  it('moves back through the history the app keeps', async () => {
    renderApp(BASENAME, `${BASENAME}/Next`)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Go back' }),
    )

    expect(await screen.findByText('Feature home')).toBeVisible()
  })

  it('starts a new page of the feature at the top', async () => {
    const router = renderApp(BASENAME)

    await userEvent.click(await screen.findByRole('link', { name: 'Next' }))

    await screen.findByText('Next page')
    expect(router.state.preventScrollReset).toBe(false)
  })

  it('keeps the scroll position when only the search parameters change', async () => {
    const router = renderApp(BASENAME)

    await userEvent.click(await screen.findByRole('button', { name: 'Filter' }))

    await waitFor(() => expect(router.state.location.search).toBe('?filter=1'))
    expect(router.state.preventScrollReset).toBe(true)
  })

  it('keeps the scroll position when the feature replaces its page', async () => {
    const router = renderApp(BASENAME)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Replace with the next page' }),
    )

    await screen.findByText('Next page')
    expect(router.state.historyAction).toBe('REPLACE')
    expect(router.state.preventScrollReset).toBe(true)
  })

  it('asks about unsaved changes before the feature leaves its page', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderApp(`${BASENAME}/Editor`)

    await userEvent.click(await screen.findByRole('link', { name: 'Next' }))

    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith(NAVIGATE_AWAY_CONFIRMATION_MESSAGE),
    )
    expect(screen.getByText('Editor')).toBeVisible()
    expect(screen.queryByText('Next page')).toBeNull()
    confirm.mockRestore()
  })

  it.each([
    ['a path of the feature it has no route for', `${BASENAME}/Nope`],
    ['a URL outside the feature', '/Other:1'],
  ])('shows the not-found page for %s', async (_, path) => {
    renderApp(path)

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
  })
})
