import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { getTeamSearchPath } from '@/utils/places/TeamSearchPlaceToken'
import { TEAM_SEARCH_PAGE_SIZE } from '@/synapse-queries/team/useTeam'
import { Team } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { getTeamSearchPageTitle } from './teamPageTitles'
import TeamSearchPage, {
  FIND_TEAMS_LABEL,
  NO_TEAMS_FOUND_TEXT,
  TEAM_SEARCH_TITLE,
} from './TeamSearchPage'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`

const ALL_TEAMS: Team[] = Array.from(
  { length: TEAM_SEARCH_PAGE_SIZE + 5 },
  (_, i) => ({ id: String(1000 + i), name: `Team ${i}` }),
)

/** Requests to `GET /teams`, by search params */
let teamSearchRequests: URLSearchParams[]

function serveTeams(teams: Team[]) {
  server.use(
    http.get(`${REPO}/teams`, ({ request }) => {
      const params = new URL(request.url).searchParams
      teamSearchRequests.push(params)
      const fragment = params.get('fragment') ?? ''
      const offset = Number(params.get('offset') ?? 0)
      const limit = Number(params.get('limit'))
      const matches = teams.filter(team => team.name!.includes(fragment))
      return HttpResponse.json({
        results: matches.slice(offset, offset + limit),
        totalNumberOfResults: matches.length,
      })
    }),
    http.get(`${REPO}/team/:id`, ({ params }) =>
      HttpResponse.json(teams.find(team => team.id === params.id)),
    ),
    http.get(`${REPO}/teamMembers/count/:id`, () =>
      HttpResponse.json({ count: 3 }),
    ),
  )
}

function renderPage(searchTerm: string, start = 0) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <TeamSearchPage place={{ searchTerm, start }} />,
      },
    ],
    { initialEntries: [getTeamSearchPath(searchTerm)] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { router, queryClient }
}

describe('TeamSearchPage', () => {
  beforeEach(() => {
    teamSearchRequests = []
  })

  it('titles the page with the search term', async () => {
    serveTeams(ALL_TEAMS)
    renderPage('cancer')

    await waitFor(() =>
      expect(document.title).toBe(getTeamSearchPageTitle('cancer')),
    )
    expect(document.title).toBe('Searching for Team: cancer')
  })

  it("leaves the app's title without a search term", async () => {
    document.title = 'The app'
    serveTeams(ALL_TEAMS)
    renderPage('')

    expect(await screen.findByText('Team 0')).toBeVisible()
    expect(getTeamSearchPageTitle('')).toBeUndefined()
    expect(document.title).toBe('The app')
  })

  it('lists the matching teams as cards linking to their Team places', async () => {
    serveTeams(ALL_TEAMS)
    renderPage('Team 3')

    expect(
      screen.getByRole('heading', { name: TEAM_SEARCH_TITLE }),
    ).toBeVisible()
    expect(screen.getByRole('textbox', { name: FIND_TEAMS_LABEL })).toHaveValue(
      'Team 3',
    )
    const link = await screen.findByRole('link', { name: 'Team 3' })
    expect(link).toHaveAttribute('href', getPlacePath('Team', '1003'))
    expect(screen.getByRole('link', { name: 'Team 30' })).toBeVisible()
    await waitFor(() =>
      expect(screen.getAllByText('3 Members')).toHaveLength(6),
    )
    expect(teamSearchRequests[0].get('fragment')).toBe('Team 3')
  })

  it('loads the next page when the end is in view and stops after a short page', async () => {
    serveTeams(ALL_TEAMS)
    const { queryClient } = renderPage('')

    await screen.findByRole('link', { name: 'Team 0' })
    expect(screen.queryByRole('link', { name: 'Team 34' })).toBeNull()

    mockAllIsIntersecting(true)
    expect(await screen.findByRole('link', { name: 'Team 34' })).toBeVisible()
    expect(screen.getAllByRole('listitem')).toHaveLength(ALL_TEAMS.length)

    // The second page was short: the end coming into view again must not request a third
    mockAllIsIntersecting(false)
    mockAllIsIntersecting(true)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(teamSearchRequests).toHaveLength(2)
    expect(teamSearchRequests[1].get('offset')).toBe(
      String(TEAM_SEARCH_PAGE_SIZE),
    )
  })

  it('starts at the place offset', async () => {
    serveTeams(ALL_TEAMS)
    renderPage('', TEAM_SEARCH_PAGE_SIZE)

    expect(await screen.findByRole('link', { name: 'Team 30' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Team 0' })).toBeNull()
  })

  it('shows the empty state when no team matches', async () => {
    serveTeams(ALL_TEAMS)
    renderPage('nothing like this')

    expect(await screen.findByText(NO_TEAMS_FOUND_TEXT)).toBeVisible()
    expect(screen.getByRole('img')).toBeVisible()
  })

  it('searches the box text at its TeamSearch place', async () => {
    serveTeams(ALL_TEAMS)
    const { router } = renderPage('')
    const box = screen.getByRole('textbox', { name: FIND_TEAMS_LABEL })

    await userEvent.type(box, 'a/b{Enter}')

    expect(router.state.location.pathname).toBe(getTeamSearchPath('a/b'))
  })

  it('shows an error from the search', async () => {
    server.use(
      http.get(`${REPO}/teams`, () =>
        HttpResponse.json({ reason: 'Search failed' }, { status: 500 }),
      ),
    )
    renderPage('x')

    expect(await screen.findByText('Search failed')).toBeVisible()
  })
})
