import {
  CLIENT_ERROR_EVENT_NAME,
  ErrorBoundaryName,
  LOG_SERVLET_PATH,
  logRouterError,
} from '@/utils/functions/clientLog'
import { HttpResponse } from 'msw'
import { act, render, screen, waitFor } from '@testing-library/react'
import { http, server } from '@/mocks/msw/server'
import { createMemoryRouter, data, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RouteErrorBoundary } from './RouteErrorBoundary'

type ClientLogRecord = {
  eventName: string
  body: { message: string }
  attributes: Record<string, string | number | undefined>
}

describe('logRouterError', () => {
  let logRecords: ClientLogRecord[]
  const originalLocation = window.location

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL('https://www.synapse.org/'),
    })
    sessionStorage.clear()
    logRecords = []
    server.use(
      http.get(/\/featureflags$/, () => HttpResponse.json({})),
      http.post(new RegExp(`/${LOG_SERVLET_PATH}$`), async ({ request }) => {
        const requestBody: unknown = await request.json()
        logRecords.push(requestBody as ClientLogRecord)
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it('reports a route error passed to RouterProvider onError while RouteErrorBoundary shows the fallback', async () => {
    const error = new Error('Route loading failed')
    const router = createMemoryRouter(
      [
        {
          path: '/',
          loader: () => {
            throw error
          },
          element: <div>Route content</div>,
          errorElement: <RouteErrorBoundary />,
        },
      ],
      { initialEntries: ['/'] },
    )

    render(<RouterProvider router={router} onError={logRouterError} />)

    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument()
    expect(screen.getByText(error.message)).toBeInTheDocument()
    await waitFor(() => {
      expect(logRecords).toHaveLength(1)
    })
    expect(logRecords[0]).toMatchObject({
      eventName: CLIENT_ERROR_EVENT_NAME,
      attributes: { 'error.boundary': ErrorBoundaryName.ROUTER },
    })
    router.dispose()
  })

  it('does not report a 404 when navigating to a URL that matches no route', async () => {
    const routeError = new Error('Route loading failed after a 404')
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <div>Home</div>,
          errorElement: <RouteErrorBoundary />,
        },
        {
          path: '/broken',
          loader: () => {
            throw routeError
          },
          element: <div>Broken</div>,
          errorElement: <RouteErrorBoundary />,
        },
      ],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} onError={logRouterError} />)
    await screen.findByText('Home')

    await act(() => router.navigate('/mistyped-url'))
    // A real route error afterwards is still reported; once it arrives, any earlier 404 report would have too.
    await act(() => router.navigate('/broken'))
    await waitFor(() => {
      expect(logRecords.map(record => record.body.message)).toContain(
        routeError.message,
      )
    })
    expect(logRecords).toHaveLength(1)
    router.dispose()
  })

  it.each([
    [401, 0],
    [403, 0],
    [404, 0],
    [500, 1],
  ])(
    'reports a route loader response with status %i %i time(s)',
    async (status, expectedReports) => {
      const routeError = new Error(
        `Route loading failed after status ${status}`,
      )
      const router = createMemoryRouter(
        [
          {
            path: '/',
            element: <div>Home</div>,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: '/status',
            loader: () => {
              // React Router represents an HTTP error response from a loader as a thrown `data()` value.
              // oxlint-disable-next-line @typescript-eslint/only-throw-error
              throw data(null, { status, statusText: `Status ${status}` })
            },
            element: <div>Status</div>,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: '/broken',
            loader: () => {
              throw routeError
            },
            element: <div>Broken</div>,
            errorElement: <RouteErrorBoundary />,
          },
        ],
        { initialEntries: ['/'] },
      )
      render(<RouterProvider router={router} onError={logRouterError} />)
      await screen.findByText('Home')

      await act(() => router.navigate('/status'))
      // A real route error afterwards is always reported; once it arrives, an earlier report would have too.
      await act(() => router.navigate('/broken'))
      await waitFor(() => {
        expect(logRecords.map(record => record.body.message)).toContain(
          routeError.message,
        )
      })
      expect(logRecords).toHaveLength(expectedReports + 1)
      router.dispose()
    },
  )
})
