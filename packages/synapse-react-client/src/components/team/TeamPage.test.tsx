import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { TEAM_MEMBERS_PAGE_SIZE } from '@/synapse-queries/team/useTeamMembersInfinite'
import {
  Team,
  TeamMember,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { TEAM_EMAIL_LABEL } from './TeamHeaderBadge'
import TeamPage, {
  getTeamViewerState,
  PUBLIC_JOIN_TEXT,
  SHOW_MAP_TEXT,
  TEAM_CLOSED_TEXT,
  TeamViewerState,
  TeamViewerStateInput,
} from './TeamPage'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TEAM_ID = '5001'
const VIEWER_ID = String(MOCK_USER_ID)
const MANAGER_ID = '7000'

const TEAM: Team = {
  id: TEAM_ID,
  name: 'Page Team',
  description: 'What the team does',
  canPublicJoin: false,
  etag: 'etag',
  createdOn: '2024-01-01T00:00:00.000Z',
  modifiedOn: '2024-01-01T00:00:00.000Z',
  createdBy: MANAGER_ID,
  modifiedBy: MANAGER_ID,
}

const NON_MEMBER_STATUS: TeamMembershipStatus = {
  teamId: TEAM_ID,
  userId: VIEWER_ID,
  isMember: false,
  hasOpenInvitation: false,
  hasOpenRequest: false,
  canJoin: false,
  membershipApprovalRequired: true,
  hasUnmetAccessRequirement: false,
  canSendEmail: false,
}

const MEMBER_STATUS: TeamMembershipStatus = {
  ...NON_MEMBER_STATUS,
  isMember: true,
  membershipApprovalRequired: false,
  canSendEmail: true,
}

function userName(id: string) {
  return `user${id}`
}

function teamMember(id: string, isAdmin: boolean): TeamMember {
  return {
    teamId: TEAM_ID,
    isAdmin,
    member: { ownerId: id, userName: userName(id), isIndividual: true },
  }
}

const onMembersRequest = vi.fn()
const onProfilesRequest = vi.fn()
const onSingleProfileRequest = vi.fn()
/** The one mock member who never uploaded a picture */
const NO_PICTURE_ID = '7002'

type PageHandlers = {
  team?: Team
  status?: TeamMembershipStatus
  viewerIsAdmin?: boolean
  memberIds?: string[]
}

function usePageHandlers({
  team = TEAM,
  status = NON_MEMBER_STATUS,
  viewerIsAdmin = false,
  memberIds = ['7001', '7002'],
}: PageHandlers = {}) {
  const managers = [teamMember(MANAGER_ID, true)]
  const members = memberIds.map(id => teamMember(id, false))
  if (status.isMember) {
    ;(viewerIsAdmin ? managers : members).push(
      teamMember(VIEWER_ID, viewerIsAdmin),
    )
  }
  server.use(
    http.get(`${REPO}/team/${TEAM_ID}`, () => HttpResponse.json(team)),
    http.get(`${REPO}/teamMembers/count/${TEAM_ID}`, () =>
      HttpResponse.json({ count: managers.length + members.length }),
    ),
    http.get(`${REPO}/team/${TEAM_ID}/member/:id/membershipStatus`, () =>
      HttpResponse.json(status),
    ),
    http.get(`${REPO}/team/${TEAM_ID}/member/:id`, ({ params }) => {
      const found = [...managers, ...members].find(
        m => m.member.ownerId === params.id,
      )
      return found
        ? HttpResponse.json(found)
        : HttpResponse.json({ reason: 'Not a member' }, { status: 404 })
    }),
    http.get(`${REPO}/teamMembers/${TEAM_ID}`, ({ request }) => {
      const params = new URL(request.url).searchParams
      onMembersRequest(Object.fromEntries(params))
      const fragment = params.get('fragment') ?? ''
      const offset = Number(params.get('offset') ?? 0)
      const limit = Number(params.get('limit') ?? TEAM_MEMBERS_PAGE_SIZE)
      const listed = (
        params.get('memberType') === 'ADMIN' ? managers : members
      ).filter(m => m.member.userName.startsWith(fragment))
      return HttpResponse.json({
        results: listed.slice(offset, offset + limit),
        totalNumberOfResults: listed.length,
      })
    }),
    // A card that loads its own profile, or asks where its picture is, would ask here
    http.get(`${REPO}/userProfile/:id`, ({ params }) => {
      onSingleProfileRequest(params.id)
      return HttpResponse.json({
        ownerId: params.id,
        userName: userName(params.id as string),
      })
    }),
    http.get(`${REPO}/userProfile/:id/image/preview`, ({ params, request }) => {
      if (new URL(request.url).searchParams.get('redirect') === 'false') {
        onSingleProfileRequest(params.id)
      }
      return new HttpResponse(new Blob(['picture'], { type: 'image/png' }))
    }),
    // Every mock member but one has a picture, whose URL comes with their profile
    http.post(`${REPO}/userProfile`, async ({ request }) => {
      const { list } = (await request.json()) as { list: string[] }
      onProfilesRequest(list.map(String))
      return HttpResponse.json({
        list: list.map(id => ({
          ownerId: String(id),
          userName: userName(String(id)),
          ...(String(id) !== NO_PICTURE_ID && {
            profilePicureFileHandleId: `picture-${id}`,
          }),
        })),
      })
    }),
    http.get(`${REPO}/team/${TEAM_ID}/openRequest`, () =>
      HttpResponse.json({
        results: [
          {
            id: '1',
            teamId: TEAM_ID,
            userId: '7100',
            createdOn: '2024-01-01T00:00:00.000Z',
          },
        ],
        totalNumberOfResults: 1,
      }),
    ),
    http.get(`${REPO}/team/${TEAM_ID}/openInvitation`, () =>
      HttpResponse.json({
        results: [
          {
            id: '2',
            teamId: TEAM_ID,
            inviteeEmail: 'invitee@example.com',
            createdOn: '2024-01-01T00:00:00.000Z',
          },
        ],
        totalNumberOfResults: 1,
      }),
    ),
  )
  return { managers, members }
}

function renderPage({ signedIn = true } = {}) {
  const router = createMemoryRouter(
    [{ path: '*', element: <TeamPage teamId={TEAM_ID} /> }],
    { initialEntries: [`/Team:${TEAM_ID}`] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    signedIn ? {} : { accessToken: undefined, isAuthenticated: false },
  )
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { queryClient }
}

describe('TeamPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a team that fails to load as its error', async () => {
    server.use(
      http.get(`${REPO}/team/${TEAM_ID}`, () =>
        HttpResponse.json({ reason: 'Team does not exist' }, { status: 404 }),
      ),
    )
    renderPage()

    expect(await screen.findByText('Team does not exist')).toBeVisible()
  })

  it('titles the page with the team name', async () => {
    usePageHandlers()
    renderPage()

    await waitFor(() => expect(document.title).toBe(TEAM.name))
  })

  it('links identifiers in the description', async () => {
    usePageHandlers({
      team: { ...TEAM, description: 'Data in syn123 for the team' },
    })
    renderPage({ signedIn: false })

    expect(await screen.findByRole('link', { name: 'syn123' })).toBeVisible()
  })

  it('shows the team members on a map', async () => {
    usePageHandlers()
    server.use(
      http.get('https://s3.amazonaws.com/geoloc.sagebase.org/*', () =>
        HttpResponse.text('[]'),
      ),
    )
    renderPage({ signedIn: false })

    await userEvent.click(
      await screen.findByRole('button', { name: SHOW_MAP_TEXT }),
    )

    expect(await screen.findByRole('dialog', { name: TEAM.name })).toBeVisible()
  })

  it('shows an anonymous user the team and a way to join', async () => {
    usePageHandlers()
    renderPage({ signedIn: false })

    expect(
      await screen.findByRole('link', { name: TEAM.name }),
    ).toHaveAttribute('href', `/Team:${TEAM_ID}`)
    expect(await screen.findByText(TEAM.description!)).toBeVisible()
    expect(await screen.findByText('3')).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Join' })).toBeVisible()
    expect(screen.queryByText(TEAM_EMAIL_LABEL)).not.toBeInTheDocument()
    expect(screen.queryByText(PUBLIC_JOIN_TEXT)).not.toBeInTheDocument()
    expect(screen.queryByText(TEAM_CLOSED_TEXT)).not.toBeInTheDocument()
  })

  it('says a team can be joined without approval', async () => {
    usePageHandlers({ team: { ...TEAM, canPublicJoin: true } })
    renderPage({ signedIn: false })

    expect(await screen.findByText(PUBLIC_JOIN_TEXT)).toBeVisible()
  })

  it('says a locked team is closed and offers no way to join', async () => {
    usePageHandlers({ team: { ...TEAM, canRequestMembership: false } })
    renderPage()

    expect(await screen.findByText(TEAM_CLOSED_TEXT)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Join' }),
    ).not.toBeInTheDocument()
  })

  it('offers an invited user a way to join a locked team', async () => {
    usePageHandlers({
      team: { ...TEAM, canRequestMembership: false },
      status: { ...NON_MEMBER_STATUS, hasOpenInvitation: true, canJoin: true },
    })
    renderPage()

    expect(await screen.findByText(TEAM_CLOSED_TEXT)).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Join' })).toBeVisible()
  })

  it("shows a member the team's email list, but no way to join", async () => {
    usePageHandlers({ status: MEMBER_STATUS })
    renderPage()

    expect(await screen.findByText(TEAM_EMAIL_LABEL)).toBeVisible()
    expect(screen.getByDisplayValue('PageTeam@synapse.org')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Join' }),
    ).not.toBeInTheDocument()
  })

  it('offers a signed-in non-member of an open team a way to join', async () => {
    usePageHandlers({ status: { ...NON_MEMBER_STATUS, canJoin: true } })
    renderPage()

    expect(await screen.findByRole('button', { name: 'Join' })).toBeVisible()
  })
})

describe('getTeamViewerState', () => {
  // Neither public nor locked: users ask a manager to join
  const REQUESTS_ALLOWED = { canPublicJoin: false, canRequestMembership: true }
  const PUBLIC = { canPublicJoin: true, canRequestMembership: false }
  const LOCKED = { canPublicJoin: false, canRequestMembership: false }
  const MEMBER = { isMember: true, canSendEmail: true }
  const NON_MEMBER = { isMember: false }

  it.each<[string, TeamViewerStateInput, TeamViewerState]>([
    [
      'an anonymous viewer of a team that takes requests may join',
      { team: REQUESTS_ALLOWED, isSignedIn: false },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: false,
        showJoin: true,
        showTeamEmail: false,
      },
    ],
    [
      "a signed-in viewer's Join waits for their membership status",
      { team: REQUESTS_ALLOWED, isSignedIn: true },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: false,
        showJoin: false,
        showTeamEmail: false,
      },
    ],
    [
      'a signed-in non-member of a team that takes requests may join',
      {
        team: REQUESTS_ALLOWED,
        isSignedIn: true,
        status: NON_MEMBER,
        teamMember: null,
      },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: false,
        showJoin: true,
        showTeamEmail: false,
      },
    ],
    [
      'a public team is open to join even when it takes no requests',
      { team: PUBLIC, isSignedIn: false },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: false,
        showJoin: true,
        showTeamEmail: false,
      },
    ],
    [
      'no one may join a locked team',
      { team: LOCKED, isSignedIn: false },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: true,
        showJoin: false,
        showTeamEmail: false,
      },
    ],
    [
      'an invited user may join a locked team',
      {
        team: LOCKED,
        isSignedIn: true,
        status: { ...NON_MEMBER, hasOpenInvitation: true },
      },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: true,
        showJoin: true,
        showTeamEmail: false,
      },
    ],
    [
      'a member sees the email list but no Join',
      {
        team: REQUESTS_ALLOWED,
        isSignedIn: true,
        status: MEMBER,
        teamMember: { isAdmin: false },
      },
      {
        isMember: true,
        isAdmin: false,
        isLockedDown: false,
        showJoin: false,
        showTeamEmail: true,
      },
    ],
    [
      'a member who may not message the team sees no email list',
      {
        team: REQUESTS_ALLOWED,
        isSignedIn: true,
        status: { isMember: true, canSendEmail: false },
      },
      {
        isMember: true,
        isAdmin: false,
        isLockedDown: false,
        showJoin: false,
        showTeamEmail: false,
      },
    ],
    [
      'a manager is an admin',
      {
        team: REQUESTS_ALLOWED,
        isSignedIn: true,
        status: MEMBER,
        teamMember: { isAdmin: true },
      },
      {
        isMember: true,
        isAdmin: true,
        isLockedDown: false,
        showJoin: false,
        showTeamEmail: true,
      },
    ],
    [
      'a former manager is no admin once their status says they left',
      {
        team: REQUESTS_ALLOWED,
        isSignedIn: true,
        status: NON_MEMBER,
        teamMember: { isAdmin: true },
      },
      {
        isMember: false,
        isAdmin: false,
        isLockedDown: false,
        showJoin: true,
        showTeamEmail: false,
      },
    ],
  ])('%s', (_, input, expected) => {
    expect(getTeamViewerState(input)).toEqual(expected)
  })
})
