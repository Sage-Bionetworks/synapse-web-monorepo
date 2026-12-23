import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SEARCH_PAGE_QUERY_PARAM } from '@/utils/SynapseConstants'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import SynapseSearchPage from './SynapseSearchPage'

describe('SynapseSearchPage', () => {
  it('keeps the scroll position when the search changes', async () => {
    // Only the URL the search writes matters here, not its results
    server.use(http.all('*', () => HttpResponse.json({}, { status: 404 })))
    const router = createMemoryRouter(
      [{ path: '*', Component: SynapseSearchPage }],
      { initialEntries: ['/SearchV2:default'] },
    )
    render(<RouterProvider router={router} />, { wrapper: createWrapper() })

    await userEvent.type(
      await screen.findByPlaceholderText('Search…'),
      'cancer{Enter}',
    )

    await waitFor(() =>
      expect(router.state.location.search).toContain(SEARCH_PAGE_QUERY_PARAM),
    )
    expect(router.state.preventScrollReset).toBe(true)
  })
})
