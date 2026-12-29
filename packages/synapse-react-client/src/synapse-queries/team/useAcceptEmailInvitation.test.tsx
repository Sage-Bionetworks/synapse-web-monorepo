import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  MembershipInvitation,
  MembershipInvtnSignedToken,
  MembershipInvtnSignedTokenConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import { renderHook } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  getInvitationEmailMismatchText,
  JOINED_TEAM_TEXT,
  useAcceptEmailInvitation,
} from './useAcceptEmailInvitation'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ME = String(MOCK_USER_ID)
const INVITATION_ID = '77'
const INVITEE_EMAIL = 'invitee@example.com'
const INVITATION_URL = `${REPO}/repo/v1/membershipInvitation/:id`

const token: MembershipInvtnSignedToken = {
  concreteType:
    MembershipInvtnSignedTokenConcreteTypeEnum.org_sagebionetworks_repo_model_MembershipInvtnSignedToken,
  hmac: 'hmac',
  membershipInvitationId: INVITATION_ID,
}
const emailInvitation: MembershipInvitation = {
  id: INVITATION_ID,
  teamId: String(MOCK_TEAM_ID),
  inviteeEmail: INVITEE_EMAIL,
}
const verificationToken = {
  concreteType: 'org.sagebionetworks.repo.model.InviteeVerificationSignedToken',
  inviteeId: ME,
  membershipInvitationId: INVITATION_ID,
}

/** Answers every request of an acceptance and records the ones that change something */
function useInvitationHandlers({
  invitation = emailInvitation,
  verificationStatus = 200,
  joinStatus = 200,
} = {}) {
  const calls = {
    read: [] as unknown[],
    binds: [] as unknown[],
    joins: [] as string[],
  }
  server.use(
    http.post(INVITATION_URL, async ({ request }) => {
      calls.read.push(await request.json())
      return HttpResponse.json(invitation)
    }),
    http.get(`${INVITATION_URL}/inviteeVerificationSignedToken`, () =>
      verificationStatus === 200
        ? HttpResponse.json(verificationToken)
        : HttpResponse.json(
            { reason: 'Not your email' },
            { status: verificationStatus },
          ),
    ),
    http.put(`${INVITATION_URL}/inviteeId`, async ({ request }) => {
      calls.binds.push(await request.json())
      return new HttpResponse(null, { status: 204 })
    }),
    http.put(`${REPO}/repo/v1/team/:teamId/member/:memberId`, ({ params }) => {
      calls.joins.push(`${String(params.teamId)}/${String(params.memberId)}`)
      return joinStatus === 200
        ? new HttpResponse(null, { status: 204 })
        : HttpResponse.json({ reason: 'Cannot join' }, { status: joinStatus })
    }),
  )
  return calls
}

function accept(myId: string | undefined) {
  const { result } = renderHook(() => useAcceptEmailInvitation(), {
    wrapper: createWrapper(),
  })
  return result.current.mutateAsync({ token, myId })
}

describe('useAcceptEmailInvitation', () => {
  it('only reads the invitation when no user is signed in', async () => {
    const calls = useInvitationHandlers()
    await expect(accept(undefined)).resolves.toEqual({
      invitation: emailInvitation,
      outcome: undefined,
    })
    expect(calls.read).toEqual([token])
    expect(calls.joins).toEqual([])
  })

  it('sends the invitee of their own invitation to their teams', async () => {
    const invitation = { ...emailInvitation, inviteeId: ME }
    const calls = useInvitationHandlers({ invitation })
    await expect(accept(ME)).resolves.toEqual({
      invitation,
      outcome: { path: `/Profile:${ME}/teams` },
    })
    expect(calls.binds).toEqual([])
    expect(calls.joins).toEqual([])
  })

  it('binds an email invitation to the user, joins the team and says so', async () => {
    const calls = useInvitationHandlers()
    await expect(accept(ME)).resolves.toEqual({
      invitation: emailInvitation,
      outcome: {
        path: `/Team:${MOCK_TEAM_ID}`,
        toast: { text: JOINED_TEAM_TEXT, variant: 'success' },
      },
    })
    expect(calls.binds).toEqual([verificationToken])
    expect(calls.joins).toEqual([`${MOCK_TEAM_ID}/${ME}`])
  })

  it('explains an invitation to an email the user does not have, and opens their profile', async () => {
    const calls = useInvitationHandlers({ verificationStatus: 403 })
    await expect(accept(ME)).resolves.toEqual({
      invitation: emailInvitation,
      outcome: {
        path: `/Profile:${ME}/profile`,
        toast: {
          text: getInvitationEmailMismatchText(INVITEE_EMAIL),
          variant: 'danger',
        },
      },
    })
    expect(calls.binds).toEqual([])
    expect(calls.joins).toEqual([])
  })

  it('fails on other verification errors', async () => {
    useInvitationHandlers({ verificationStatus: 500 })
    await expect(accept(ME)).rejects.toMatchObject({ status: 500 })
  })

  it('sends the user to their teams when joining fails', async () => {
    useInvitationHandlers({ joinStatus: 403 })
    await expect(accept(ME)).resolves.toEqual({
      invitation: emailInvitation,
      outcome: { path: `/Profile:${ME}/teams` },
    })
  })
})
