import { mockProjectHeader } from '@/mocks/entity/mockEntity'
import {
  getUserTeamIdsHandler,
  UserTeamIdsHandlerOptions,
} from '@/mocks/msw/handlers/teamHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { FAVORITES, PROJECTS } from '@/utils/APIConstants'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  getProfilePlacePath,
  ProjectFilter,
} from '@/utils/places/ProfilePlaceToken'
import { getProjectSearchPath } from '@/utils/searchDefaults'
import {
  EntityHeader,
  PaginatedResults,
  ProjectHeaderList,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { PROJECTS_PAGE_SIZE } from '@/components/ProjectList/ProjectList'
import { LAST_ACTIVITY_DATE_FORMAT } from '@/components/ProjectList/ProjectRow'
import ProfileProjectsArea, { FAVORITES_HELP_TEXT } from './ProfileProjectsArea'

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ME = String(MOCK_USER_ID)
const TEAM_LIST = `${backendOrigin}/repo/v1/teamList`

const projectsPath = (projectFilter: ProjectFilter, teamId?: string) =>
  getProfilePlacePath({ userId: ME, area: 'projects', projectFilter, teamId })

type MockTeam = { id: string; name: string }
const teams: MockTeam[] = [
  { id: '11', name: 'Alpha Team' },
  { id: '22', name: 'Beta Team' },
]

function project(id: string, name: string) {
  return { ...mockProjectHeader, id, name }
}

/** Serves `pages` in order by `nextPageToken`, recording each request's query parameters */
function useProjectPages(pages: ProjectHeaderList[]) {
  const requests: URLSearchParams[] = []
  server.use(
    http.get(`${backendOrigin}${PROJECTS}`, ({ request }) => {
      const searchParams = new URL(request.url).searchParams
      requests.push(searchParams)
      const index = Number(searchParams.get('nextPageToken') ?? 0)
      return HttpResponse.json(pages[index])
    }),
  )
  return requests
}

/**
 * Serves `teamList` as the user's teams, a page of `pageSize` at a time. Returns the requests for team IDs, with
 * their user and page token.
 */
function useTeams(
  teamList: MockTeam[],
  options: Pick<UserTeamIdsHandlerOptions, 'pageSize' | 'failingPages'> = {},
) {
  const requests: { userId: string; nextPageToken: string | null }[] = []
  server.use(
    getUserTeamIdsHandler(backendOrigin, {
      ...options,
      teamIds: teamList.map(team => team.id),
      onRequest: (userId, searchParams) =>
        requests.push({
          userId,
          nextPageToken: searchParams.get('nextPageToken'),
        }),
    }),
    http.post<never, { list: number[] }>(TEAM_LIST, async ({ request }) => {
      const { list } = await request.json()
      return HttpResponse.json({
        list: teamList.filter(team => list.includes(Number(team.id))),
      })
    }),
  )
  return requests
}

function renderArea(projectFilter: ProjectFilter, teamId?: string) {
  const user = userEvent.setup()
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <ProfileProjectsArea
            userId={ME}
            projectFilter={projectFilter}
            teamId={teamId}
          />
        ),
      },
    ],
    { initialEntries: [projectsPath(projectFilter, teamId)] },
  )
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  const currentPath = () =>
    router.state.location.pathname + router.state.location.search
  return { user, router, queryClient, currentPath }
}

describe('ProfileProjectsArea', () => {
  beforeEach(() => useTeams(teams))

  it.each<[ProjectFilter, string | undefined, Record<string, string>]>([
    ['all', undefined, { filter: 'ALL' }],
    ['created_by_me', undefined, { filter: 'CREATED' }],
    ['shared_directly_with_me', undefined, { filter: 'PARTICIPATED' }],
    ['all_my_team_projects', undefined, { filter: 'TEAM' }],
    ['team', '22', { filter: 'TEAM', teamId: '22' }],
  ])(
    'requests the %s filter',
    async (projectFilter, teamId, expectedParams) => {
      const requests = useProjectPages([
        { results: [project('syn1', 'First project')] },
      ])
      renderArea(projectFilter, teamId)
      await screen.findByRole('link', { name: 'First project' })
      expect(Object.fromEntries(requests[0])).toEqual({
        ...expectedParams,
        sort: 'LAST_ACTIVITY',
        sortDirection: 'DESC',
        limit: String(PROJECTS_PAGE_SIZE),
      })
    },
  )

  it('pushes the chosen filter onto the history', async () => {
    useProjectPages([{ results: [] }])
    const { user, router, currentPath } = renderArea('all')
    await user.click(screen.getByRole('button', { name: 'Created by me' }))
    expect(currentPath()).toBe(projectsPath('created_by_me'))
    expect(router.state.historyAction).toBe('PUSH')
  })

  it('lists the teams of every page in the By Team menu and navigates to their projects', async () => {
    const requests = useTeams(teams, { pageSize: 1 })
    useProjectPages([{ results: [] }])
    const { user, router, currentPath } = renderArea('all')
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests).toEqual([
      { userId: ME, nextPageToken: null },
      { userId: ME, nextPageToken: '1' },
    ])
    await user.click(await screen.findByRole('button', { name: 'By Team' }))
    // Opening the menu chooses no filter of the group
    expect(currentPath()).toBe(projectsPath('all'))
    const menu = screen.getByRole('menu')
    await waitFor(() =>
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map(item => item.textContent ?? ''),
      ).toEqual(['All of my teams', 'Alpha Team', 'Beta Team']),
    )
    await user.click(within(menu).getByRole('menuitem', { name: 'Beta Team' }))
    expect(currentPath()).toBe(projectsPath('team', '22'))
    expect(router.state.historyAction).toBe('PUSH')
  })

  it('stops loading teams after a page fails, keeping the teams loaded so far', async () => {
    const requests = useTeams(teams, { pageSize: 1, failingPages: [1] })
    useProjectPages([{ results: [] }])
    const { user, queryClient } = renderArea('all')
    await waitFor(() => expect(requests).toHaveLength(2))
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(requests).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'By Team' }))
    expect(
      within(screen.getByRole('menu'))
        .getAllByRole('menuitem')
        .map(item => item.textContent ?? ''),
    ).toEqual(['All of my teams', 'Alpha Team'])
  })

  it('hides By Team when the user has no teams', async () => {
    useTeams([])
    useProjectPages([{ results: [project('syn1', 'First project')] }])
    const { queryClient } = renderArea('all')
    await screen.findByRole('link', { name: 'First project' })
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByRole('button', { name: 'By Team' }),
    ).not.toBeInTheDocument()
  })

  it.each<[ProjectFilter, string | undefined]>([
    ['all_my_team_projects', undefined],
    ['team', '22'],
  ])(
    'shows By Team as the chosen filter of the group with the %s filter',
    async (projectFilter, teamId) => {
      useProjectPages([{ results: [] }])
      renderArea(projectFilter, teamId)
      const filters = screen.getByRole('group', { name: 'Project filter' })
      expect(
        await within(filters).findByRole('button', { name: 'By Team' }),
      ).toHaveAttribute('aria-pressed', 'true')
      expect(
        within(filters).getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'false')
    },
  )

  it('sorts a newly chosen column in its default direction and flips the same column, without navigating', async () => {
    const requests = useProjectPages([{ results: [] }])
    const { user, router, currentPath } = renderArea('all')
    await waitFor(() => expect(requests).toHaveLength(1))

    await user.click(screen.getByRole('button', { name: 'Name' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[1].get('sort')).toBe('PROJECT_NAME')
    expect(requests[1].get('sortDirection')).toBe('ASC')

    await user.click(screen.getByRole('button', { name: 'Name' }))
    await waitFor(() => expect(requests).toHaveLength(3))
    expect(requests[2].get('sort')).toBe('PROJECT_NAME')
    expect(requests[2].get('sortDirection')).toBe('DESC')

    // Last activity, descending, is already cached from the first request
    await user.click(screen.getByRole('button', { name: 'Last Activity On' }))
    expect(
      screen.getByRole('columnheader', { name: 'Last Activity On' }),
    ).toHaveAttribute('aria-sort', 'descending')
    expect(
      screen.getByRole('columnheader', { name: 'Name' }),
    ).not.toHaveAttribute('aria-sort')

    expect(currentPath()).toBe(projectsPath('all'))
    expect(router.state.historyAction).toBe('POP')
  })

  it('loads the next page when the end of the list is in view', async () => {
    const requests = useProjectPages([
      { results: [project('syn1', 'First project')], nextPageToken: '1' },
      { results: [project('syn2', 'Second project')] },
    ])
    renderArea('all')
    await screen.findByRole('link', { name: 'First project' })
    mockAllIsIntersecting(true)
    await screen.findByRole('link', { name: 'Second project' })
    expect(requests[1].get('nextPageToken')).toBe('1')
  })

  it('shows no rows when there are no projects', async () => {
    useProjectPages([{ results: [] }])
    renderArea('all')
    await waitFor(() =>
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(),
    )
    expect(screen.getAllByRole('row')).toHaveLength(1)
  })

  it('shows an error when the projects fail to load', async () => {
    server.use(
      http.get(`${backendOrigin}${PROJECTS}`, () =>
        HttpResponse.json({ reason: 'Projects unavailable' }, { status: 500 }),
      ),
    )
    renderArea('all')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Projects unavailable',
    )
  })

  it('shows each project with its link, the date of its last activity and details on hover', async () => {
    useProjectPages([{ results: [project('syn1', 'First project')] }])
    const { user } = renderArea('all')
    const link = await screen.findByRole('link', { name: 'First project' })
    expect(link).toHaveAttribute('href', '/Synapse:syn1')
    const [, lastActivityCell] = within(link.closest('tr')!).getAllByRole(
      'cell',
    )
    expect(lastActivityCell.textContent).toBe(
      formatDate(
        dayjs(mockProjectHeader.lastActivity),
        LAST_ACTIVITY_DATE_FORMAT,
      ),
    )

    await user.hover(link)
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('ID: syn1')
    expect(tooltip).toHaveTextContent(
      `Modified On: ${formatDate(dayjs(mockProjectHeader.modifiedOn))}`,
    )
    await waitFor(() =>
      expect(tooltip).toHaveTextContent(
        new RegExp(`Modified By: .*@${MOCK_USER_NAME}`),
      ),
    )
  })

  describe('favorites', () => {
    function useFavorites(results: EntityHeader[]) {
      server.use(
        http.get(`${backendOrigin}${FAVORITES}`, () =>
          HttpResponse.json<PaginatedResults<EntityHeader>>({
            totalNumberOfResults: results.length,
            results,
          }),
        ),
      )
    }

    it('lists only favorite projects, without Last Activity', async () => {
      useFavorites([
        {
          id: 'syn5',
          name: 'Favorite project',
          type: 'org.sagebionetworks.repo.model.Project',
        } as EntityHeader,
        {
          id: 'syn6',
          name: 'Favorite file',
          type: 'org.sagebionetworks.repo.model.FileEntity',
        } as EntityHeader,
      ])
      renderArea('favorites')
      await screen.findByRole('link', { name: 'Favorite project' })
      expect(
        screen.queryByRole('link', { name: 'Favorite file' }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText('Last Activity On')).not.toBeInTheDocument()
    })

    it('explains favorites when there are none', async () => {
      useFavorites([])
      renderArea('favorites')
      expect(await screen.findByText(FAVORITES_HELP_TEXT)).toBeInTheDocument()
    })
  })

  it('searches all projects for the words of the box', async () => {
    useProjectPages([{ results: [] }])
    const { user, currentPath } = renderArea('all')
    await user.type(
      screen.getByRole('textbox', { name: 'Project name' }),
      'cancer data',
    )
    await user.click(
      screen.getByRole('button', { name: 'Search All Projects' }),
    )
    expect(currentPath()).toBe(getProjectSearchPath('cancer data'))
  })

  it('opens the create project dialog', async () => {
    useProjectPages([{ results: [] }])
    const { user } = renderArea('all')
    await user.click(
      screen.getByRole('button', { name: 'Create a New Project' }),
    )
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
