import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { TeamMembershipStatus } from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  getAlreadyInvitedText,
  Invitee,
  InviteToTeamError,
  useInviteToTeam,
} from './useInviteToTeam'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TEAM_ID = mockTeamData.id

const user = (ownerId: string, userName: string): Invitee => ({
  kind: 'user',
  header: { ownerId, userName, isIndividual: true },
})
const email = (address: string): Invitee => ({ kind: 'email', email: address })

const invitedAlready = user('1000', 'invitedAlready')
const newUser = user('1001', 'newUser')
const member = user('1002', 'member')
const requester = user('1003', 'requester')

const STATUSES: Record<string, Partial<TeamMembershipStatus>> = {
  '1000': { hasOpenInvitation: true },
  '1001': {},
  '1002': { isMember: true },
  '1003': { canJoin: true, hasOpenRequest: true },
}

/** Each call the invitations made, in order */
const calls = vi.fn<(call: string) => void>()

function registerInviteHandlers({
  failingEmail,
}: { failingEmail?: string } = {}) {
  server.use(
    http.get(
      `${REPO}/team/${TEAM_ID}/member/:principalId/membershipStatus`,
      ({ params }) => {
        const principalId = String(params.principalId)
        calls(`status ${principalId}`)
        return HttpResponse.json({
          teamId: TEAM_ID,
          userId: principalId,
          isMember: false,
          hasOpenInvitation: false,
          hasOpenRequest: false,
          canJoin: false,
          membershipApprovalRequired: true,
          hasUnmetAccessRequirement: false,
          canSendEmail: true,
          ...STATUSES[principalId],
        })
      },
    ),
    http.post(`${REPO}/membershipInvitation`, async ({ request }) => {
      const body = (await request.json()) as {
        inviteeEmail?: string
        inviteeId?: string
      }
      const invitee = body.inviteeEmail ?? body.inviteeId
      calls(`invite ${invitee}`)
      if (invitee === failingEmail) {
        return HttpResponse.json(
          { reason: 'Invitation rejected' },
          { status: 400 },
        )
      }
      return HttpResponse.json({ ...body, id: '1' }, { status: 201 })
    }),
    http.put(`${REPO}/team/${TEAM_ID}/member/:principalId`, ({ params }) => {
      calls(`add ${String(params.principalId)}`)
      return new HttpResponse(null, { status: 204 })
    }),
  )
}

function renderInviteToTeam() {
  return renderHook(() => useInviteToTeam(), { wrapper: createWrapper() })
}

async function inviteAndFail(invitees: Invitee[]) {
  const { result } = renderInviteToTeam()
  const failure = await result.current
    .mutateAsync({ teamId: TEAM_ID, invitees, message: 'Welcome' })
    .then(
      () => undefined,
      (error: unknown) => error,
    )
  if (!(failure instanceof InviteToTeamError)) {
    throw new Error(`Expected an InviteToTeamError, got ${String(failure)}`)
  }
  return failure
}

describe('useInviteToTeam', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('invites email addresses first, skips members and adds users who asked to join', async () => {
    registerInviteHandlers()
    const { result } = renderInviteToTeam()

    result.current.mutate({
      teamId: TEAM_ID,
      invitees: [member, requester, email('a@example.org'), newUser],
      message: 'Welcome',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls.mock.calls.map(([call]) => call)).toEqual([
      'invite a@example.org',
      'status 1002',
      'status 1003',
      'add 1003',
      'status 1001',
      'invite 1001',
    ])
  })

  it('stops at a user who already has an open invitation, keeping only the invitees after them', async () => {
    registerInviteHandlers()

    const failure = await inviteAndFail([
      invitedAlready,
      newUser,
      email('a@example.org'),
    ])

    expect(failure.message).toBe(getAlreadyInvitedText('invitedAlready'))
    expect(failure.remaining).toEqual([newUser])
    expect(calls.mock.calls.map(([call]) => call)).toEqual([
      'invite a@example.org',
      'status 1000',
    ])
  })

  it('keeps the failed invitee and the ones after it when an invitation fails', async () => {
    registerInviteHandlers({ failingEmail: 'b@example.org' })

    const failure = await inviteAndFail([
      newUser,
      email('a@example.org'),
      email('b@example.org'),
      email('c@example.org'),
    ])

    expect(failure.message).toBe('Invitation rejected')
    expect(failure.cause).toBeInstanceOf(SynapseClientError)
    expect(failure.remaining).toEqual([
      email('b@example.org'),
      email('c@example.org'),
      newUser,
    ])
    expect(calls.mock.calls.map(([call]) => call)).toEqual([
      'invite a@example.org',
      'invite b@example.org',
    ])
  })
})
