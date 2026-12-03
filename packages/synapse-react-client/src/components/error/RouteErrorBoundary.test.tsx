import {
  CLIENT_ERROR_EVENT_NAME,
  ErrorBoundaryName,
  LOG_SERVLET_PATH,
  logRouterError,
} from '@/utils/functions/clientLog'
import { HttpResponse } from 'msw'
import { render, screen, waitFor } from '@testing-library/react'
import { http, server } from '@/mocks/msw/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RouteErrorBoundary } from './RouteErrorBoundary'

type ClientLogRecord = {
  eventName: string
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
})
