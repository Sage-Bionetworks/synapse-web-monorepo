import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SEARCH_PAGE_QUERY_PARAM } from '@/utils/SynapseConstants'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { getSearchPageTitle } from './searchPageTitle'
import SynapseSearchPage from './SynapseSearchPage'

const APP_TITLE = 'The app'

/** The search page at `search`, with its results answered as not found: only the page itself matters */
function renderSearchPage(search = '') {
  server.use(http.all('*', () => HttpResponse.json({}, { status: 404 })))
  const router = createMemoryRouter(
    [{ path: '*', Component: SynapseSearchPage }],
    { initialEntries: [`/SearchV2:default${search}`] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return router
}

describe('SynapseSearchPage', () => {
  beforeEach(() => {
    document.title = APP_TITLE
  })

  it('titles the page by the terms it searches for', async () => {
    const query = JSON.stringify({ queryTerm: ['cancer', 'genomics'] })
    renderSearchPage(`?${SEARCH_PAGE_QUERY_PARAM}=${encodeURIComponent(query)}`)

    await waitFor(() =>
      expect(document.title).toBe(getSearchPageTitle(['cancer', 'genomics'])),
    )
    expect(document.title).toBe('Searching for: cancer genomics')
  })

  it("leaves the app's title for a search without terms", async () => {
    renderSearchPage()

    expect(await screen.findByPlaceholderText('Search…')).toBeVisible()
    expect(getSearchPageTitle([])).toBeUndefined()
    expect(document.title).toBe(APP_TITLE)
  })

  it('keeps the scroll position when the search changes', async () => {
    const router = renderSearchPage()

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
