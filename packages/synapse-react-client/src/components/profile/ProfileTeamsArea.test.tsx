import { server } from '@/mocks/msw/server'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import {
  getOpenMembershipRequestCountHandler,
  getUserTeamIdsHandler,
} from '@/mocks/msw/handlers/teamHandlers'
import { mockTeamOpenRequests } from '@/mocks/team/mockTeam'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getTeamSearchPath } from '@/utils/places/TeamSearchPlaceToken'
import {
  BatchFileRequest,
  FileHandleAssociateType,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { createMemoryRouter, RouterProvider } from 'react-router'
import ProfileTeamsArea, {
  EMPTY_TEAMS_TEXT,
  PENDING_JOIN_REQUESTS_TOOLTIP,
} from './ProfileTeamsArea'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPO = `${REPO_ORIGIN}/repo/v1`
const USER_ID = '1234'
const MANAGED_TEAM_ID = '9001'
const OTHER_TEAM_ID = '9002'
const NEXT_PAGE_TEAM_ID = '9003'
const ICON_TEAM_ID = '9004'
const TEAM_ICON_FILE_HANDLE_ID = '5555'
const TEAM_NAMES: Record<string, string> = {
  [MANAGED_TEAM_ID]: 'Alpha Team',
  [OTHER_TEAM_ID]: 'Beta Team',
  [NEXT_PAGE_TEAM_ID]: 'Gamma Team',
  [ICON_TEAM_ID]: 'Delta Team',
}
const TEAM_ICONS: Record<string, string> = {
  [ICON_TEAM_ID]: TEAM_ICON_FILE_HANDLE_ID,
}

const onTeamIdsRequest = vi.fn()
const onTeamOpenRequestsRequest = vi.fn()

type TeamHandlersOptions = {
  pageSize?: number
  /** Whether any of the user's managed teams has open requests */
  hasOpenRequests?: boolean
  failingPages?: number[]
}

function useTeamHandlers(
  teamIds: string[],
  {
    pageSize = 10,
    hasOpenRequests = true,
    failingPages = [],
  }: TeamHandlersOptions = {},
) {
  server.use(
    getUserTeamIdsHandler(REPO_ORIGIN, {
      teamIds,
      pageSize,
      failingPages,
      onRequest: (_userId, searchParams) => {
        onTeamIdsRequest(Object.fromEntries(searchParams))
      },
    }),
    http.post<never, { list: string[] }>(
      `${REPO}/teamList`,
      async ({ request }) => {
        const { list } = await request.json()
        return HttpResponse.json({
          list: list.map(id => ({
            id: String(id),
            name: TEAM_NAMES[id],
            icon: TEAM_ICONS[id],
          })),
        })
      },
    ),
    getOpenMembershipRequestCountHandler(
      REPO_ORIGIN,
      hasOpenRequests ? mockTeamOpenRequests : [],
    ),
    // Only the managed team's requests are readable; the others answer 403 as Synapse does for non-managers
    http.get(`${REPO}/team/:id/openRequest`, ({ params }) => {
      onTeamOpenRequestsRequest(params.id)
      return params.id === MANAGED_TEAM_ID
        ? HttpResponse.json({ results: [], totalNumberOfResults: 3 })
        : HttpResponse.json({ reason: 'Forbidden' }, { status: 403 })
    }),
    http.get(`${REPO}/user/:id/openInvitation`, () =>
      HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
    ),
  )
}

/** The area with its search text held the way ProfilePage holds it */
function ControlledArea() {
  const [searchText, setSearchText] = useState('')
  return (
    <ProfileTeamsArea
      userId={USER_ID}
      searchText={searchText}
      onSearchTextChange={setSearchText}
    />
  )
}

function renderArea() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <ControlledArea /> },
      { path: '*', element: <p>Navigated</p> },
    ],
    { initialEntries: ['/'] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { router, queryClient }
}

describe('ProfileTeamsArea', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists the teams by name with relative links to their team pages', async () => {
    useTeamHandlers([MANAGED_TEAM_ID, OTHER_TEAM_ID])
    renderArea()

    expect(
      await screen.findByRole('link', { name: 'Alpha Team' }),
    ).toHaveAttribute('href', `/Team:${MANAGED_TEAM_ID}`)
    expect(screen.getByRole('link', { name: 'Beta Team' })).toHaveAttribute(
      'href',
      `/Team:${OTHER_TEAM_ID}`,
    )
    expect(onTeamIdsRequest).toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'TEAM_NAME', ascending: 'true' }),
    )
  })

  it('renders each team from the team list without looking the team up again', async () => {
    useTeamHandlers([MANAGED_TEAM_ID, OTHER_TEAM_ID], {
      hasOpenRequests: false,
    })
    const requestedPaths: string[] = []
    const recordRequest = ({ request }: { request: Request }) => {
      requestedPaths.push(new URL(request.url).pathname)
    }
    server.events.on('request:start', recordRequest)
    try {
      const { queryClient } = renderArea()
      await screen.findByRole('link', { name: 'Beta Team' })
      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    } finally {
      server.events.removeListener('request:start', recordRequest)
    }

    expect(
      requestedPaths.filter(
        path =>
          path.startsWith('/repo/v1/userGroupHeaders') ||
          /^\/repo\/v1\/team\/\d+$/.test(path),
      ),
    ).toEqual([])
  })

  it("shows a team's picture when it has one", async () => {
    useTeamHandlers([ICON_TEAM_ID], { hasOpenRequests: false })
    const onFileBatchRequest = vi.fn<(body: BatchFileRequest) => void>()
    server.use(
      http.post(`${REPO_ORIGIN}${FILE_HANDLE_BATCH}`, async ({ request }) => {
        onFileBatchRequest((await request.clone().json()) as BatchFileRequest)
        return undefined
      }),
      ...getFilePreviewHandlers(REPO_ORIGIN, [
        {
          fileHandleId: TEAM_ICON_FILE_HANDLE_ID,
          preSignedURL: 'https://mock-presigned-url.test/team-icon.png',
          body: 'icon',
          contentType: 'image/png',
        },
      ]),
    )
    renderArea()

    const link = await screen.findByRole('link', { name: 'Delta Team' })
    // The test setup gives every object URL this value
    await waitFor(() =>
      expect(link.querySelector('img')).toHaveAttribute(
        'src',
        'blob:mockBlobUrlConfiguredInTestSetup',
      ),
    )
    expect(onFileBatchRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requestedFiles: [
          {
            fileHandleId: TEAM_ICON_FILE_HANDLE_ID,
            associateObjectId: ICON_TEAM_ID,
            associateObjectType: FileHandleAssociateType.TeamAttachment,
          },
        ],
      }),
    )
  })

  it('shows the open request count only for teams whose requests the user may read', async () => {
    useTeamHandlers([MANAGED_TEAM_ID, OTHER_TEAM_ID])
    renderArea()

    const managedRow = (await screen.findByRole('link', { name: 'Alpha Team' }))
      .parentElement!
    expect(
      await within(managedRow).findByLabelText(PENDING_JOIN_REQUESTS_TOOLTIP),
    ).toHaveTextContent('3')
    await waitFor(() =>
      expect(onTeamOpenRequestsRequest).toHaveBeenCalledWith(OTHER_TEAM_ID),
    )
    const otherRow = screen.getByRole('link', {
      name: 'Beta Team',
    }).parentElement!
    expect(
      within(otherRow).queryByLabelText(PENDING_JOIN_REQUESTS_TOOLTIP),
    ).not.toBeInTheDocument()
  })

  it("asks for no team's requests when none of the user's teams has any", async () => {
    useTeamHandlers([MANAGED_TEAM_ID, OTHER_TEAM_ID], {
      hasOpenRequests: false,
    })
    const { queryClient } = renderArea()

    await screen.findByRole('link', { name: 'Alpha Team' })
    // Once the list and the total have settled, nothing else is running; a per-team count would still be fetching
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(onTeamOpenRequestsRequest).not.toHaveBeenCalled()
  })

  it('shows "— Empty" when the user has no teams', async () => {
    useTeamHandlers([])
    renderArea()

    expect(await screen.findByText(EMPTY_TEAMS_TEXT)).toBeInTheDocument()
  })

  it("shows the error when the user's teams can't be loaded", async () => {
    useTeamHandlers([MANAGED_TEAM_ID], { failingPages: [0] })
    renderArea()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Alpha Team' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY_TEAMS_TEXT)).not.toBeInTheDocument()
  })

  it('loads the next page when the end of the list is in view', async () => {
    useTeamHandlers([MANAGED_TEAM_ID, NEXT_PAGE_TEAM_ID], { pageSize: 1 })
    renderArea()

    await screen.findByRole('link', { name: 'Alpha Team' })
    expect(
      screen.queryByRole('link', { name: 'Gamma Team' }),
    ).not.toBeInTheDocument()
    mockAllIsIntersecting(true)

    expect(
      await screen.findByRole('link', { name: 'Gamma Team' }),
    ).toBeInTheDocument()
    expect(onTeamIdsRequest).toHaveBeenLastCalledWith(
      expect.objectContaining({ nextPageToken: '1' }),
    )
  })

  it('searches all teams for the entered name', async () => {
    useTeamHandlers([])
    const { router } = renderArea()
    const user = userEvent.setup()

    await user.type(
      screen.getByRole('textbox', { name: 'Team name' }),
      'a b{Enter}',
    )

    expect(router.state.location.pathname).toBe(getTeamSearchPath('a b'))
  })

  it('goes to the new team after creating it', async () => {
    useTeamHandlers([])
    server.use(
      http.post(`${REPO}/team`, () =>
        HttpResponse.json({ id: '777', name: 'New Team' }, { status: 201 }),
      ),
    )
    const { router } = renderArea()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Create a New Team' }))
    await user.type(await screen.findByLabelText('Team Name'), 'New Team')
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/Team:777'),
    )
  })
})
