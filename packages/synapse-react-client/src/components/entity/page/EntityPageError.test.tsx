import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { MembershipInvitation } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import EntityPageError, {
  TEAM_INVITATIONS_ACCESS_TEXT,
} from './EntityPageError'

vi.mock('@/components/ToastMessage/ToastMessage')
vi.mock('@/components/UserOrTeamBadge/UserOrTeamBadge', () => ({
  default: () => <span />,
}))

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const ENTITY_ID = 'syn123'
const INVITATION: MembershipInvitation = {
  id: 'inv-1',
  teamId: String(MOCK_TEAM_ID),
  inviteeId: String(MOCK_USER_ID),
  createdBy: '1',
  createdOn: '2024-01-01T00:00:00.000Z',
}

let invitations: MembershipInvitation[]
let hasJoined: boolean

beforeEach(() => {
  invitations = [INVITATION]
  hasJoined = false
  server.use(
    http.get(`${REPO}/user/:userId/openInvitation`, () =>
      HttpResponse.json({
        results: invitations,
        totalNumberOfResults: invitations.length,
      }),
    ),
    http.get(`${REPO}/team/:teamId/member/:memberId/membershipStatus`, () =>
      HttpResponse.json({
        teamId: INVITATION.teamId,
        userId: INVITATION.inviteeId,
        isMember: hasJoined,
        hasOpenInvitation: !hasJoined,
        hasOpenRequest: false,
        canJoin: true,
        membershipApprovalRequired: false,
        hasUnmetAccessRequirement: false,
        canSendEmail: false,
      }),
    ),
    http.get(`${REPO}/team/:teamId/accessRequirement`, () =>
      HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
    ),
    http.put(`${REPO}/team/:teamId/member/:memberId`, () => {
      hasJoined = true
      return new HttpResponse(null, { status: 200 })
    }),
  )
})

function renderError(status: number, isAuthenticated = true) {
  const { wrapperFn: Wrapper, queryClient } = createWrapperAndQueryClient(
    isAuthenticated ? {} : { accessToken: undefined, isAuthenticated: false },
  )
  render(
    <MemoryRouter>
      <Wrapper>
        <EntityPageError
          error={new SynapseClientError(status, 'Error', '')}
          place={{ entityId: ENTITY_ID, isDraft: false }}
        />
      </Wrapper>
    </MemoryRouter>,
  )
  return queryClient
}

describe('EntityPageError', () => {
  it("shows a signed-in user's team invitations when access is denied", async () => {
    renderError(403)
    expect(
      await screen.findByText(TEAM_INVITATIONS_ACCESS_TEXT),
    ).toBeInTheDocument()
  })

  it('shows no invitations heading when the user has none', async () => {
    invitations = []
    const queryClient = renderError(403)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByText(TEAM_INVITATIONS_ACCESS_TEXT),
    ).not.toBeInTheDocument()
  })

  it('shows no invitations for a missing entity', async () => {
    const queryClient = renderError(404)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByText(TEAM_INVITATIONS_ACCESS_TEXT),
    ).not.toBeInTheDocument()
  })

  it('shows no invitations to a signed-out user', async () => {
    const queryClient = renderError(403, false)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByText(TEAM_INVITATIONS_ACCESS_TEXT),
    ).not.toBeInTheDocument()
  })

  it('reloads the entity after the user joins an invited team', async () => {
    const user = userEvent.setup()
    const queryClient = renderError(403)
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Join' })).toBeEnabled(),
    )
    await user.click(screen.getByRole('button', { name: 'Join' }))

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith(
        expect.objectContaining({
          queryKey: expect.arrayContaining([
            expect.objectContaining({ id: ENTITY_ID }),
          ]),
        }),
      ),
    )
  })
})
