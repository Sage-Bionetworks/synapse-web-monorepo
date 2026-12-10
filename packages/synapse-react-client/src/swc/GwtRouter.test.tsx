import { NOT_FOUND_TITLE } from '@/components/error/ErrorPage'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { logRouterError } from '@/utils/functions/clientLog'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  Link,
  Navigate,
  RouteObject,
  useNavigate,
  useSearchParams,
} from 'react-router'
import type { Mock, MockInstance } from 'vitest'
import {
  GwtHostedRoutes,
  GwtRouter,
  LOCATION_CHANGE_EVENT,
  LocationChangeEventDetail,
} from './GwtRouter'

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logRouterError: vi.fn(),
}))

const BASE_PATH = '/DataAccessManagement:default'

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => void navigate(-1)}>Back</button>
}

function Broken(): never {
  throw new Error('Route exploded')
}

const routes: RouteObject[] = [
  { index: true, element: <p>Index page</p> },
  {
    path: 'FormTemplates',
    element: (
      <>
        <p>Form templates page</p>
        <Link to="/Submissions">Submissions</Link>
      </>
    ),
  },
  {
    path: 'Submissions',
    element: (
      <>
        <p>Submissions page</p>
        <BackButton />
      </>
    ),
  },
  { path: 'Old', element: <Navigate to="/Submissions" replace /> },
  { path: 'Broken', element: <Broken /> },
]

/** What SWC's Html5Historian does when GWT writes a URL. */
function gwtWritesUrl(path: string, replace = false) {
  if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }
  window.dispatchEvent(
    new CustomEvent<LocationChangeEventDetail>(LOCATION_CHANGE_EVENT, {
      detail: { replace },
    }),
  )
}

describe('GwtHostedRoutes', () => {
  let isNavigationDeclined: boolean
  let navigate: Mock<(path: string, replace: boolean) => void>
  let scrollTo: MockInstance<typeof window.scrollTo>

  beforeEach(() => {
    isNavigationDeclined = false
    // What GWT does: a push is a place change, which the page may decline (unsaved changes); a replace rewrites the URL.
    navigate = vi.fn((path: string, replace: boolean) => {
      if (!isNavigationDeclined) {
        gwtWritesUrl(path, replace)
      }
    })
    window.SWC = { navigate }
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    delete window.SWC
  })

  function renderAt(path: string, basePath = BASE_PATH) {
    window.history.replaceState(null, '', path)
    return render(<GwtHostedRoutes basePath={basePath} routes={routes} />, {
      wrapper: createWrapper(),
    })
  }

  it('shows the route for the current URL', () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    expect(screen.getByText('Form templates page')).toBeInTheDocument()
  })

  it('accepts a base path with a trailing slash, as GWT builds them', () => {
    renderAt(BASE_PATH, `${BASE_PATH}/`)
    expect(screen.getByText('Index page')).toBeInTheDocument()
  })

  it('builds links from the path the feature is mounted at', () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    expect(screen.getByRole('link', { name: 'Submissions' })).toHaveAttribute(
      'href',
      `${BASE_PATH}/Submissions`,
    )
  })

  it('navigates through GWT and shows the new route', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(navigate).toHaveBeenCalledWith(`${BASE_PATH}/Submissions`, false)
    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(window.location.pathname).toBe(`${BASE_PATH}/Submissions`)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('stays on the page when GWT declines the navigation', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    isNavigationDeclined = true
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(navigate).toHaveBeenCalled()
    expect(screen.getByText('Form templates page')).toBeInTheDocument()
    expect(window.location.pathname).toBe(`${BASE_PATH}/FormTemplates`)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('replaces the URL through GWT for a redirect', async () => {
    renderAt(`${BASE_PATH}/Old`)

    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(navigate).toHaveBeenCalledWith(`${BASE_PATH}/Submissions`, true)
    expect(window.location.pathname).toBe(`${BASE_PATH}/Submissions`)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('shows the route for a URL GWT writes itself, e.g. after handling a link click', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)

    act(() => gwtWritesUrl(`${BASE_PATH}/Submissions`))

    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('keeps the scroll position for a push that changes only the search params', () => {
    renderAt(`${BASE_PATH}/Submissions`)

    act(() => gwtWritesUrl(`${BASE_PATH}/Submissions?taskId=1`))

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('shows the not found page for a path that matches none of the routes', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderAt(`${BASE_PATH}/NoSuchPage`)

    expect(screen.getByText(NOT_FOUND_TITLE)).toBeInTheDocument()
  })

  it('does not scroll when GWT moves to a URL outside the feature', () => {
    renderAt(`${BASE_PATH}/FormTemplates`)

    act(() => gwtWritesUrl('/Synapse:syn123'))

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('shows the route GWT moved to on Back', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))
    await screen.findByText('Submissions page')

    act(() => window.history.back())

    expect(await screen.findByText('Form templates page')).toBeInTheDocument()
  })

  it('goes back in the browser history for navigate(-1), without a GWT navigation', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))
    navigate.mockClear()

    await userEvent.click(await screen.findByRole('button', { name: 'Back' }))

    expect(await screen.findByText('Form templates page')).toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('shows the error page when a route throws, reports it, and recovers on leaving it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderAt(`${BASE_PATH}/Broken`)

    expect(
      (await screen.findAllByText(/Route exploded/))[0],
    ).toBeInTheDocument()
    expect(logRouterError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Route exploded' }),
      expect.anything(),
    )

    act(() => gwtWritesUrl(`${BASE_PATH}/Submissions`))
    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
  })

  it('uses the browser history outside SWC', async () => {
    delete window.SWC
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(window.location.pathname).toBe(`${BASE_PATH}/Submissions`)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })
})

describe('GwtRouter', () => {
  afterEach(() => {
    delete window.SWC
  })

  function Page() {
    const [searchParams] = useSearchParams()
    if (searchParams.has('break')) {
      throw new Error('Page exploded')
    }
    return <p>Session {searchParams.get('sessionId')}</p>
  }

  it('shows a page that reads the full URL, with no basename', () => {
    window.history.replaceState(null, '', '/Grid:default?sessionId=abc')
    render(
      <GwtRouter>
        <Page />
      </GwtRouter>,
    )
    expect(screen.getByText('Session abc')).toBeInTheDocument()
  })

  it('shows the error page when the page throws, reports it, and recovers when the path changes', async () => {
    vi.mocked(logRouterError).mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState(null, '', '/Grid:default?break')
    render(
      <GwtRouter>
        <Page />
      </GwtRouter>,
    )

    expect((await screen.findAllByText(/Page exploded/))[0]).toBeInTheDocument()
    expect(logRouterError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Page exploded' }),
      expect.anything(),
    )

    act(() => gwtWritesUrl('/Grid:other?sessionId=def'))
    expect(await screen.findByText('Session def')).toBeInTheDocument()
  })
})
