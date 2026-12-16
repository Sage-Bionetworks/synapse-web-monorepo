import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import SynapseClient from '@/synapse-client'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { MembershipInvitation } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  ChallengeTeam,
  CreateChallengeTeamRequest,
  CreateTeamRequest,
  Team,
} from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { uniqueId } from 'lodash-es'
import { http, HttpResponse } from 'msw'
import useCreateAndRegisterChallengeTeam from './useCreateAndRegisterChallengeTeam'

function render() {
  const renderedHook = renderHook(() => useCreateAndRegisterChallengeTeam(), {
    wrapper: createWrapper(),
  })

  expect(renderedHook.result.current.createAndRegisterTeam).toBeDefined()
  expect(renderedHook.result.current.isPending).toBe(false)
  expect(renderedHook.result.current.errors).not.toBeDefined()

  return renderedHook
}
const mockCreateTeam = vi.spyOn(SynapseClient, 'createTeam')
const mockRegisterForChallenge = vi.spyOn(
  SynapseClient,
  'registerChallengeTeam',
)

const apiError = new SynapseClientError(
  400,
  'Something failed',
  expect.getState().currentTestName!,
)

function createTeamSuccessMock(teamRequest: CreateTeamRequest): Promise<Team> {
  return Promise.resolve({
    ...teamRequest,
    id: uniqueId(),
    etag: 'etag',
    createdOn: new Date().toISOString(),
    createdBy: String(MOCK_USER_ID),
    modifiedOn: new Date().toISOString(),
    modifiedBy: String(MOCK_USER_ID),
  })
}

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const mockInviteUser = vi.fn<(invitation: MembershipInvitation) => void>()

/** Records each invitation the hook sends; each one fails when `fails` */
function serveInvitations(fails = false) {
  server.use(
    http.post<never, MembershipInvitation>(
      `${backendOrigin}/repo/v1/membershipInvitation`,
      async ({ request }) => {
        const invitation = await request.json()
        mockInviteUser(invitation)
        if (fails) {
          return HttpResponse.json(
            { reason: apiError.message },
            { status: apiError.status },
          )
        }
        return HttpResponse.json(
          {
            ...invitation,
            id: uniqueId(),
            createdOn: new Date().toISOString(),
            createdBy: String(MOCK_USER_ID),
          },
          { status: 201 },
        )
      },
    ),
  )
}

function registerForChallengeSuccessMock(
  request: CreateChallengeTeamRequest,
): Promise<ChallengeTeam> {
  return Promise.resolve({
    ...request,
    id: uniqueId(),
    etag: 'etag',
  })
}

const teamName = 'foobar'
const challengeId = '456789'
const inviteeEmails = ['foo@bar.com', 'fake@email.net']
const message = 'Join my team!'

describe('useCreateAndRegisterChallengeTeam', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a team, registers it for a challenge, and sends invitations to join the team', async () => {
    mockCreateTeam.mockImplementation(createTeamSuccessMock)
    serveInvitations()
    mockRegisterForChallenge.mockImplementation(registerForChallengeSuccessMock)

    const { result } = render()

    let responses: Awaited<
      ReturnType<typeof result.current.createAndRegisterTeam>
    > | null = null
    await act(async () => {
      responses = await result.current.createAndRegisterTeam(
        { name: teamName },
        challengeId,
        inviteeEmails,
        message,
      )
    })

    expect(responses).toBeDefined()

    // Check team creation
    expect(mockCreateTeam).toHaveBeenCalledWith(
      { name: teamName },
      MOCK_ACCESS_TOKEN,
    )
    const createdTeam = responses![0]
    expect(createdTeam.name).toBe(teamName)

    // Check challenge registration
    expect(mockRegisterForChallenge).toHaveBeenCalledWith(
      {
        teamId: createdTeam.id,
        challengeId,
      },
      MOCK_ACCESS_TOKEN,
    )
    expect(responses![1]).toEqual(
      expect.objectContaining({
        teamId: createdTeam.id,
        challengeId,
      }),
    )

    // Check invitations
    expect(mockInviteUser).toHaveBeenCalledTimes(inviteeEmails.length)
    for (const inviteeEmail of inviteeEmails) {
      expect(mockInviteUser).toHaveBeenCalledWith({
        teamId: createdTeam.id,
        inviteeEmail,
        message,
      })
    }
    expect(responses![2].length).toBe(inviteeEmails.length)
  })
  it('does not send invitations if no emails are specified', async () => {
    const emptyInviteeEmails: string[] = []
    mockCreateTeam.mockImplementation(createTeamSuccessMock)
    serveInvitations()
    mockRegisterForChallenge.mockImplementation(registerForChallengeSuccessMock)

    const { result } = render()

    let responses: Awaited<
      ReturnType<typeof result.current.createAndRegisterTeam>
    > | null = null
    await act(async () => {
      responses = await result.current.createAndRegisterTeam(
        { name: teamName },
        challengeId,
        emptyInviteeEmails,
        message,
      )
    })

    expect(responses).toBeDefined()

    // Check team creation
    expect(mockCreateTeam).toHaveBeenCalledWith(
      { name: teamName },
      MOCK_ACCESS_TOKEN,
    )
    const createdTeam = responses![0]
    expect(createdTeam.name).toBe(teamName)

    // Check challenge registration
    expect(mockRegisterForChallenge).toHaveBeenCalledWith(
      {
        teamId: createdTeam.id,
        challengeId,
      },
      MOCK_ACCESS_TOKEN,
    )
    expect(responses![1]).toEqual(
      expect.objectContaining({
        teamId: createdTeam.id,
        challengeId,
      }),
    )

    // Check invitations
    expect(mockInviteUser).not.toHaveBeenCalled()
    expect(responses![2].length).toBe(0)
  })
  it('returns an error if the team creation fails, and does not attempt registration or invitations', async () => {
    mockCreateTeam.mockRejectedValue(apiError)

    const { result } = render()

    await act(async () => {
      await expect(
        result.current.createAndRegisterTeam(
          { name: teamName },
          challengeId,
          inviteeEmails,
          message,
        ),
      ).rejects.toThrow(apiError)
    })

    await waitFor(() => {
      // Check team creation
      expect(mockCreateTeam).toHaveBeenCalledWith(
        { name: teamName },
        MOCK_ACCESS_TOKEN,
      )

      expect(result.current.errors).toHaveLength(1)
      expect(result.current.errors![0].status).toBe(apiError.status)
      expect(result.current.errors![0].message).toBe(apiError.message)

      expect(mockRegisterForChallenge).not.toHaveBeenCalled()
      expect(mockInviteUser).not.toHaveBeenCalled()
    })
  })

  it('returns an error if the challenge registration fails, invitations are still sent', async () => {
    mockCreateTeam.mockImplementation(createTeamSuccessMock)
    serveInvitations()
    mockRegisterForChallenge.mockRejectedValue(apiError)

    const { result } = render()

    await act(async () => {
      await expect(
        result.current.createAndRegisterTeam(
          { name: teamName },
          challengeId,
          inviteeEmails,
          message,
        ),
      ).rejects.toThrow(apiError)
    })

    // Check team creation
    expect(mockCreateTeam).toHaveBeenCalledWith(
      { name: teamName },
      MOCK_ACCESS_TOKEN,
    )

    // Check challenge registration
    expect(mockRegisterForChallenge).toHaveBeenCalled()
    // Check invitations
    expect(mockInviteUser).toHaveBeenCalledTimes(inviteeEmails.length)

    await waitFor(() => {
      expect(result.current.errors).toHaveLength(1)
      expect(result.current.errors![0].status).toBe(apiError.status)
      expect(result.current.errors![0].message).toBe(apiError.message)
    })
  })

  it('returns an error if invitations fail, challenge registration is still attempted', async () => {
    mockCreateTeam.mockImplementation(createTeamSuccessMock)
    serveInvitations(true)
    mockRegisterForChallenge.mockImplementation(registerForChallengeSuccessMock)

    const { result } = render()

    await act(async () => {
      await expect(
        result.current.createAndRegisterTeam(
          { name: teamName },
          challengeId,
          inviteeEmails,
          message,
        ),
      ).rejects.toThrow(apiError.message)
    })

    // Check team creation
    expect(mockCreateTeam).toHaveBeenCalledWith(
      { name: teamName },
      MOCK_ACCESS_TOKEN,
    )

    // Check challenge registration
    expect(mockRegisterForChallenge).toHaveBeenCalled()
    // Check invitations
    expect(mockInviteUser).toHaveBeenCalledTimes(1)

    await waitFor(() => {
      expect(result.current.errors).toHaveLength(1)
      expect(result.current.errors![0].status).toBe(apiError.status)
      expect(result.current.errors![0].message).toBe(apiError.message)
    })
  })
})
