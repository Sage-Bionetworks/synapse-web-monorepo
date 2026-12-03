import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Navigate, RouteObject } from 'react-router'
import { GwtHostedRoutes } from './GwtHostedRoutes'

const BASE_PATH = '/DataAccessManagement:default'

const routes: RouteObject[] = [
  { index: true, element: <p>Index page</p> },
  {
    path: 'FormTemplates',
    element: (
      <>
        <p>Form templates page</p>
        <Link to="../Submissions">Submissions</Link>
      </>
    ),
  },
  { path: 'Submissions', element: <p>Submissions page</p> },
  { path: 'Old', element: <Navigate to="../Submissions" replace /> },
]

function currentPath() {
  return window.location.pathname
}

describe('GwtHostedRoutes', () => {
  let isNavigationDeclined: boolean
  let navigate: ReturnType<
    typeof vi.fn<(path: string, replace: boolean) => void>
  >
  let scrollTo: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    isNavigationDeclined = false
    // What GWT does: a push is a place change, which the page may decline (unsaved changes); a replace rewrites the URL.
    navigate = vi.fn((path: string, replace: boolean) => {
      if (isNavigationDeclined) {
        return
      }
      if (replace) {
        window.history.replaceState(null, '', path)
      } else {
        window.history.pushState(null, '', path)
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
    return render(<GwtHostedRoutes basePath={basePath} routes={routes} />)
  }

  it('shows the route for the current URL', () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    expect(screen.getByText('Form templates page')).toBeInTheDocument()
  })

  it('accepts a base path with a trailing slash, as GWT builds them', () => {
    renderAt(BASE_PATH, `${BASE_PATH}/`)
    expect(screen.getByText('Index page')).toBeInTheDocument()
  })

  it('navigates through GWT and shows the new route', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(navigate).toHaveBeenCalledWith(`${BASE_PATH}/Submissions`, false)
    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(currentPath()).toBe(`${BASE_PATH}/Submissions`)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('stays on the page when GWT declines the navigation', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    isNavigationDeclined = true
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(navigate).toHaveBeenCalled()
    expect(screen.getByText('Form templates page')).toBeInTheDocument()
    expect(currentPath()).toBe(`${BASE_PATH}/FormTemplates`)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('replaces the URL through GWT for a redirect', async () => {
    renderAt(`${BASE_PATH}/Old`)

    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(navigate).toHaveBeenCalledWith(`${BASE_PATH}/Submissions`, true)
    expect(currentPath()).toBe(`${BASE_PATH}/Submissions`)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('shows the route GWT moved to on Back', async () => {
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))
    await screen.findByText('Submissions page')

    act(() => window.history.back())

    expect(await screen.findByText('Form templates page')).toBeInTheDocument()
  })

  it('uses the browser history outside SWC', async () => {
    delete window.SWC
    renderAt(`${BASE_PATH}/FormTemplates`)
    await userEvent.click(screen.getByRole('link', { name: 'Submissions' }))

    expect(await screen.findByText('Submissions page')).toBeInTheDocument()
    expect(currentPath()).toBe(`${BASE_PATH}/Submissions`)
  })
})
