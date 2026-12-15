import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createRoutesStub,
  Link,
  RouteObject,
  useLocation,
  useNavigate,
} from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import HostedRoutes from './HostedRoutes'

const BASENAME = '/Feature:0'

function NextPage() {
  const navigate = useNavigate()
  return (
    <>
      <p>Next page</p>
      <button onClick={() => void navigate('..')}>Back to the feature</button>
    </>
  )
}

/** A feature whose paths are written from its root, as synapse-react-client's features are. */
const FEATURE_ROUTES: RouteObject[] = [
  {
    path: '/',
    element: (
      <>
        <p>Feature home</p>
        <Link to="/Next">Next</Link>
      </>
    ),
  },
  { path: '/Next', element: <NextPage /> },
]

function AppLocation() {
  return <p>The app is at {useLocation().pathname}</p>
}

const App = createRoutesStub([
  {
    path: '*',
    Component: () => (
      <>
        <HostedRoutes basename={BASENAME} routes={FEATURE_ROUTES} />
        <AppLocation />
      </>
    ),
  },
])

describe('HostedRoutes', () => {
  it("navigates the app's router to the feature's paths under its basename", async () => {
    render(<App initialEntries={[BASENAME]} />)

    const link = screen.getByRole('link', { name: 'Next' })
    expect(link).toHaveAttribute('href', `${BASENAME}/Next`)
    await userEvent.click(link)

    expect(await screen.findByText('Next page')).toBeVisible()
    expect(screen.getByText(`The app is at ${BASENAME}/Next`)).toBeVisible()
  })

  it("resolves the feature's relative navigations within it", async () => {
    render(<App initialEntries={[`${BASENAME}/Next`]} />)

    await userEvent.click(
      screen.getByRole('button', { name: 'Back to the feature' }),
    )

    expect(await screen.findByText('Feature home')).toBeVisible()
    expect(screen.getByText(`The app is at ${BASENAME}`)).toBeVisible()
  })

  it.each([
    ['a path of the feature it has no route for', `${BASENAME}/Nope`],
    ['a URL outside the feature', '/Other:1'],
  ])('shows the not-found page for %s', (_, path) => {
    render(<App initialEntries={[path]} />)

    expect(screen.getByText(NOT_FOUND_TITLE)).toBeVisible()
  })
})
