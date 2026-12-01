import { logRouterError } from '@/utils/functions/clientLog'
import { HttpResponse } from 'msw'
import { render, screen, waitFor } from '@testing-library/react'
import { http, server } from '@/mocks/msw/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { RouteErrorBoundary } from './RouteErrorBoundary'

type ClientLogRecord = {
  eventName: string
  attributes: Record<string, string | number | undefined>
}

describe('RouteErrorBoundary', () => {
  let logRecords: ClientLogRecord[]

  beforeEach(() => {
    sessionStorage.clear()
    logRecords = []
    server.use(
      http.post(/\/Portal\/log$/, async ({ request }) => {
        const requestBody: unknown = await request.json()
        logRecords.push(requestBody as ClientLogRecord)
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  it('reports a route error and still shows the route fallback', async () => {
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
      eventName: 'src.error_boundary',
      attributes: { 'error.boundary': 'RouterProvider' },
    })
    router.dispose()
  })
})
