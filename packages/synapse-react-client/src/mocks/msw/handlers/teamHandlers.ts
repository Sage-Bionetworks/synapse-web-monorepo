import { delay } from '@/synapse-client/HttpClient'
import {
  Count,
  IdList,
  InviteeVerificationSignedToken,
  PaginatedTeamIds,
  ResponseMessage,
} from '@sage-bionetworks/synapse-client'
import {
  AccessControlList,
  CreateMembershipRequestRequest,
  CreateTeamRequest,
  JoinTeamSignedToken,
  ListWrapper,
  MembershipInvitation,
  MembershipRequest,
  PaginatedResults,
  Team,
  TeamMember,
  TeamMembershipStatus,
  UserGroupHeader,
} from '@sage-bionetworks/synapse-types'
import { cloneDeep, uniqueId } from 'lodash-es'
import { http, HttpResponse } from 'msw'
import {
  mockTeamAcl,
  mockTeamMembers,
  mockTeamMembershipInvitations,
  mockTeamMembershipStatuses,
  mockTeamOpenRequests,
  mockTeams,
} from '../../team/mockTeam'
import { MOCK_USER_ID, mockUserData } from '../../user/mock_user_profile'
import { SynapseApiResponse } from '../handlers'
import BasicMockedCrudService from '../util/BasicMockedCrudService'
import { getPage, notFound } from '../util/mockResponses'

function createMockTeamState() {
  return {
    teams: new BasicMockedCrudService<Team, 'id'>({
      initialData: mockTeams as Team[],
      idField: 'id',
      autoGenerateId: true,
    }),
    statuses: new BasicMockedCrudService<TeamMembershipStatus>({
      initialData: mockTeamMembershipStatuses as TeamMembershipStatus[],
    }),
    members: cloneDeep(mockTeamMembers) as TeamMember[],
    acls: new BasicMockedCrudService<AccessControlList, 'id'>({
      initialData: [mockTeamAcl as AccessControlList],
      idField: 'id',
    }),
    openRequests: cloneDeep(mockTeamOpenRequests) as MembershipRequest[],
  }
}

let mockTeamState = createMockTeamState()

/** The mock membership invitations of one set of team handlers; {@link resetMockTeamData} restores its fixtures */
export class MockInvitationStore {
  private readonly initialInvitations: readonly MembershipInvitation[]
  service: BasicMockedCrudService<MembershipInvitation, 'id'>

  constructor(initialInvitations: readonly MembershipInvitation[]) {
    this.initialInvitations = initialInvitations
    this.service = this.createService()
  }

  private createService() {
    return new BasicMockedCrudService<MembershipInvitation, 'id'>({
      initialData: [...this.initialInvitations],
      idField: 'id',
    })
  }

  reset() {
    this.service = this.createService()
  }
}

const invitationStores: MockInvitationStore[] = []

function createInvitationStore(
  initialInvitations: readonly MembershipInvitation[],
) {
  const store = new MockInvitationStore(initialInvitations)
  invitationStores.push(store)
  return store
}

const defaultInvitationStore = createInvitationStore(
  mockTeamMembershipInvitations,
)

/**
 * Restores the mock teams, members, statuses, ACLs, open requests and invitations to their fixtures, undoing what
 * earlier requests changed. `server.ts` calls it after every test, and Storybook's preview before every story.
 */
export function resetMockTeamData() {
  mockTeamState = createMockTeamState()
  invitationStores.forEach(store => store.reset())
}

function getTeamMembershipStatusByTeamIdMemberId(
  teamId: string,
  memberId: string,
): TeamMembershipStatus | undefined {
  return mockTeamState.statuses.getOneByPredicate(
    membership =>
      membership.teamId === teamId && membership.userId === memberId,
  )
}

function findTeamMember(
  teamId: string,
  principalId: string,
): TeamMember | undefined {
  return mockTeamState.members.find(
    member => member.teamId === teamId && member.member.ownerId === principalId,
  )
}

function getUserGroupHeader(principalId: string): UserGroupHeader {
  return (
    mockUserData.find(user => String(user.id) === principalId)
      ?.userGroupHeader ?? {
      ownerId: principalId,
      userName: `user${principalId}`,
      isIndividual: true,
    }
  )
}

function addTeamMember(teamId: string, principalId: string) {
  if (!findTeamMember(teamId, principalId)) {
    mockTeamState.members.push({
      teamId,
      member: getUserGroupHeader(principalId),
      isAdmin: false,
    })
  }
}

export function getTeamHandler(backendOrigin: string) {
  return http.get(`${backendOrigin}/repo/v1/team/:teamId`, ({ params }) => {
    const team = mockTeamState.teams.getOneById(params.teamId as string)
    if (team) {
      return HttpResponse.json(team, { status: 200 })
    }
    return notFound(`Team id: '${params.teamId}' does not exist`)
  })
}

export function getTeamListHandler(backendOrigin: string) {
  return http.post<never, IdList>(
    `${backendOrigin}/repo/v1/teamList`,
    async ({ request }) => {
      const requestBody = await request.json()
      const teams: Team[] = []
      for (const teamId of requestBody.list!) {
        const team = mockTeamState.teams.getOneById(teamId.toString())
        if (!team) {
          return notFound(`Team with id ${teamId} not found`)
        }
        teams.push(team)
      }

      const response: SynapseApiResponse<ListWrapper<Team>> = {
        concreteType: 'org.sagebionetworks.repo.model.Team',
        list: teams,
      }

      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export function getCreateTeamHandler(backendOrigin: string) {
  return http.post<never, CreateTeamRequest>(
    `${backendOrigin}/repo/v1/team`,
    async ({ request }) => {
      const requestBody: CreateTeamRequest = await request.json()

      const createdTeam = mockTeamState.teams.create({
        ...requestBody,
        createdBy: String(MOCK_USER_ID),
        createdOn: new Date().toISOString(),
        etag: 'etag',
        modifiedBy: String(MOCK_USER_ID),
        modifiedOn: new Date().toISOString(),
      })

      mockTeamState.statuses.create({
        teamId: createdTeam.id,
        userId: String(MOCK_USER_ID),
        isMember: true,
        hasOpenInvitation: false,
        hasOpenRequest: false,
        canJoin: false,
        membershipApprovalRequired: false,
        hasUnmetAccessRequirement: false,
        canSendEmail: true,
      })

      // Avoid a race condition where the data in the arrays may not have updated before subsequent calls are made by the client
      await delay(250)

      return HttpResponse.json(createdTeam, { status: 201 })
    },
  )
}

export function getTeamMembershipStatusHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/team/:teamId/member/:memberId/membershipStatus`,
    ({ params }) => {
      const teamId = params.teamId as string
      const memberId = params.memberId as string
      if (!mockTeamState.teams.getOneById(teamId)) {
        return notFound(
          `getTeamMembershipStatusHandler could not locate a team with ID ${teamId}`,
        )
      }
      const membershipStatus: TeamMembershipStatus =
        getTeamMembershipStatusByTeamIdMemberId(teamId, memberId) ?? {
          teamId: teamId,
          userId: memberId,
          isMember: false,
          hasOpenInvitation: false,
          hasOpenRequest: false,
          canJoin: true,
          membershipApprovalRequired: false,
          hasUnmetAccessRequirement: false,
          canSendEmail: false,
        }
      return HttpResponse.json(membershipStatus, { status: 200 })
    },
  )
}

export function getUpdateTeamMembershipStatusHandler(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return http.put(
    `${backendOrigin}/repo/v1/team/:teamId/member/:memberId`,
    ({ params }) => {
      const teamId = params.teamId as string
      const memberId = params.memberId as string
      if (!mockTeamState.teams.getOneById(teamId)) {
        return notFound(
          `getTeamMembershipStatusHandler could not locate a team with ID ${teamId}`,
        )
      }
      const existingStatus = getTeamMembershipStatusByTeamIdMemberId(
        teamId,
        memberId,
      )
      if (existingStatus) {
        Object.assign(existingStatus, {
          isMember: true,
          hasOpenInvitation: false,
          hasOpenRequest: false,
        })
      } else {
        mockTeamState.statuses.create({
          teamId: teamId,
          userId: memberId,
          isMember: true,
          hasOpenInvitation: false,
          hasOpenRequest: false,
          canJoin: true,
          membershipApprovalRequired: false,
          hasUnmetAccessRequirement: false,
          canSendEmail: false,
        })
      }
      addTeamMember(teamId, memberId)
      // Remove any open invitation for this user/team so subsequent GET reflects the accepted state
      const invitation = invitations.service.getOneByPredicate(
        inv => inv.teamId === teamId && inv.inviteeId === memberId,
      )
      if (invitation?.id) {
        invitations.service.delete(invitation.id)
      }
      // Adding a user accepts their request to join
      mockTeamState.openRequests = mockTeamState.openRequests.filter(
        openRequest =>
          !(openRequest.teamId === teamId && openRequest.userId === memberId),
      )
      return HttpResponse.json('', { status: 201 })
    },
  )
}

export function getCreateTeamMembershipRequestHandler(backendOrigin: string) {
  return http.post<never, CreateMembershipRequestRequest>(
    `${backendOrigin}/repo/v1/membershipRequest`,
    async ({ request }) => {
      const requestBody: CreateMembershipRequestRequest = await request.json()

      const response: SynapseApiResponse<MembershipRequest> = {
        ...requestBody,
        id: uniqueId(),
        createdOn: new Date().toISOString(),
        createdBy: String(MOCK_USER_ID),
      }
      return HttpResponse.json(response, { status: 201 })
    },
  )
}

export function getOpenInvitationsForUserHandler(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return http.get(
    `${backendOrigin}/repo/v1/user/:userId/openInvitation`,
    ({ params }) => {
      const userInvitations = invitations.service.getMany(
        inv => String(inv.inviteeId) === String(params.userId),
      )
      const response: SynapseApiResponse<
        PaginatedResults<MembershipInvitation>
      > = {
        results: userInvitations,
        totalNumberOfResults: userInvitations.length,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export function getDeleteMembershipInvitationHandler(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return http.delete(
    `${backendOrigin}/repo/v1/membershipInvitation/:invitationId`,
    ({ params }) => {
      const invitationId = params.invitationId as string
      if (!invitations.service.getOneById(invitationId)) {
        return notFound(
          `Membership invitation with ID ${invitationId} not found`,
        )
      }
      invitations.service.delete(invitationId)
      return new HttpResponse(null, { status: 204 })
    },
  )
}

/** The number of team IDs on a page of a mock user's teams */
export const MOCK_USER_TEAM_IDS_PAGE_SIZE = 10

/** The mock teams a user is a member of, sorted by name when `sortByName` */
function getUserTeams(userId: string, sortByName: boolean): Team[] {
  const teams = mockTeamState.statuses
    .getMany(membership => membership.isMember && membership.userId === userId)
    .flatMap(
      membership => mockTeamState.teams.getOneById(membership.teamId) ?? [],
    )
  return sortByName
    ? teams.toSorted((a, b) => a.name.localeCompare(b.name))
    : teams
}

/** How {@link getUserTeamIdsHandler} serves a user's team IDs */
export type UserTeamIdsHandlerOptions = {
  /** The IDs to serve, in this order. By default, the mock teams the user is a member of, sorted as requested. */
  teamIds?: string[]
  /** The number of IDs on a page */
  pageSize?: number
  /** The indexes of the pages that fail with a server error */
  failingPages?: number[]
  /** Called with the user ID and query of each request */
  onRequest?: (userId: string, searchParams: URLSearchParams) => void
}

/**
 * Serves `GET /user/:id/team/id`, a page of team IDs at a time. The next page token is the offset of the next page,
 * so with a page size of 1 it is the index of the next page.
 */
export function getUserTeamIdsHandler(
  backendOrigin: string,
  {
    teamIds,
    pageSize = MOCK_USER_TEAM_IDS_PAGE_SIZE,
    failingPages = [],
    onRequest,
  }: UserTeamIdsHandlerOptions = {},
) {
  return http.get(
    `${backendOrigin}/repo/v1/user/:userId/team/id`,
    ({ params, request }) => {
      const userId = params.userId as string
      const searchParams = new URL(request.url).searchParams
      onRequest?.(userId, searchParams)
      const offset = Number(searchParams.get('nextPageToken') ?? 0)
      if (failingPages.includes(Math.floor(offset / pageSize))) {
        const errorResponse: SynapseApiResponse<PaginatedTeamIds> = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: 'Mock server error for this page of team IDs',
        }
        return HttpResponse.json(errorResponse, { status: 500 })
      }
      const ids = teamIds ?? getUserTeamIds(userId, searchParams)
      const nextOffset = offset + pageSize
      const response: SynapseApiResponse<PaginatedTeamIds> = {
        teamIds: ids.slice(offset, nextOffset),
        nextPageToken: nextOffset < ids.length ? String(nextOffset) : undefined,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/** The IDs of the mock teams the user is a member of, sorted as the request asks */
function getUserTeamIds(userId: string, searchParams: URLSearchParams) {
  const teams = getUserTeams(userId, searchParams.get('sort') === 'TEAM_NAME')
  if (searchParams.get('ascending') === 'false') {
    teams.reverse()
  }
  return teams.map(team => team.id)
}

/** Serves `GET /user/:id/team`: the mock teams the user is a member of, by offset and limit */
export function getUserTeamsHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/user/:userId/team`,
    ({ params, request }) => {
      const teams = getUserTeams(params.userId as string, false)
      const response: SynapseApiResponse<PaginatedResults<Team>> = getPage(
        teams,
        new URL(request.url).searchParams,
      )
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/**
 * Serves `GET /team/:id/openRequest`: the team's requests among `openRequests` (by default the mock team state's), by
 * offset and limit
 */
export function getTeamOpenRequestsHandler(
  backendOrigin: string,
  openRequests?: readonly MembershipRequest[],
) {
  return http.get(
    `${backendOrigin}/repo/v1/team/:teamId/openRequest`,
    ({ params, request }) => {
      const teamRequests = (openRequests ?? mockTeamState.openRequests).filter(
        openRequest => openRequest.teamId === params.teamId,
      )
      const response: SynapseApiResponse<PaginatedResults<MembershipRequest>> =
        getPage(teamRequests, new URL(request.url).searchParams)
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/** Serves `GET /membershipRequest/openRequestCount`: the number of `openRequests` (by default the mock team state's) */
export function getOpenMembershipRequestCountHandler(
  backendOrigin: string,
  openRequests?: readonly MembershipRequest[],
) {
  return http.get(
    `${backendOrigin}/repo/v1/membershipRequest/openRequestCount`,
    () => {
      const response: SynapseApiResponse<Count> = {
        count: (openRequests ?? mockTeamState.openRequests).length,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/** Serves `GET /team/:id/member/:principalId`: the member, or 404 when the principal is not in the team */
export function getTeamMemberHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/team/:teamId/member/:memberId`,
    ({ params }) => {
      const teamMember = findTeamMember(
        params.teamId as string,
        params.memberId as string,
      )
      if (!teamMember) {
        return notFound(
          `${params.memberId} is not a member of team ${params.teamId}`,
        )
      }
      return HttpResponse.json(teamMember, { status: 200 })
    },
  )
}

function isTeamMemberMatch(
  teamMember: TeamMember,
  teamId: string,
  searchParams: URLSearchParams,
) {
  const memberType = searchParams.get('memberType') ?? 'ALL'
  const fragment = searchParams.get('fragment')?.toLowerCase()
  const { member, isAdmin } = teamMember
  return (
    teamMember.teamId === teamId &&
    (memberType === 'ALL' || isAdmin === (memberType === 'ADMIN')) &&
    (!fragment ||
      [member.userName, member.firstName, member.lastName].some(name =>
        name?.toLowerCase().startsWith(fragment),
      ))
  )
}

/** Serves `GET /teamMembers/:id`: the team's members of `memberType` whose name starts with `fragment`, by offset and limit */
export function getTeamMembersHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/teamMembers/:teamId`,
    ({ params, request }) => {
      const searchParams = new URL(request.url).searchParams
      const members = mockTeamState.members.filter(member =>
        isTeamMemberMatch(member, params.teamId as string, searchParams),
      )
      const response: SynapseApiResponse<PaginatedResults<TeamMember>> =
        getPage(members, searchParams)
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/** Serves `GET /teamMembers/count/:id`: the number of the team's members whose name starts with `fragment` */
export function getTeamMemberCountHandler(backendOrigin: string) {
  return http.get(
    `${backendOrigin}/repo/v1/teamMembers/count/:teamId`,
    ({ params, request }) => {
      const searchParams = new URL(request.url).searchParams
      const response: SynapseApiResponse<Count> = {
        count: mockTeamState.members.filter(member =>
          isTeamMemberMatch(member, params.teamId as string, searchParams),
        ).length,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/**
 * Serves `PUT /team/:id/member/:principalId/permission?isAdmin=`. The path is not in the OpenAPI spec (PLFM-10244);
 * the client calls it through the hand-written TeamMemberPermissionServicesApi.
 */
export function getSetTeamMemberPermissionHandler(backendOrigin: string) {
  return http.put(
    `${backendOrigin}/repo/v1/team/:teamId/member/:memberId/permission`,
    ({ params, request }) => {
      const teamMember = findTeamMember(
        params.teamId as string,
        params.memberId as string,
      )
      if (!teamMember) {
        return notFound(
          `${params.memberId} is not a member of team ${params.teamId}`,
        )
      }
      teamMember.isAdmin =
        new URL(request.url).searchParams.get('isAdmin') === 'true'
      return new HttpResponse(null, { status: 200 })
    },
  )
}

/** Serves `DELETE /team/:id/member/:principalId`: removes the member from the team */
export function getDeleteTeamMemberHandler(backendOrigin: string) {
  return http.delete(
    `${backendOrigin}/repo/v1/team/:teamId/member/:memberId`,
    ({ params }) => {
      const teamId = params.teamId as string
      const memberId = params.memberId as string
      const teamMember = findTeamMember(teamId, memberId)
      mockTeamState.members = mockTeamState.members.filter(
        member => member !== teamMember,
      )
      const status = getTeamMembershipStatusByTeamIdMemberId(teamId, memberId)
      if (status) {
        status.isMember = false
      }
      return new HttpResponse(null, { status: 200 })
    },
  )
}

/** Serves `GET /teams`: the mock teams whose name contains `fragment`, by offset and limit */
export function getSearchTeamsHandler(backendOrigin: string) {
  return http.get(`${backendOrigin}/repo/v1/teams`, ({ request }) => {
    const searchParams = new URL(request.url).searchParams
    const fragment = searchParams.get('fragment')?.toLowerCase() ?? ''
    const teams = mockTeamState.teams
      .getAll()
      .filter(team => team.name.toLowerCase().includes(fragment))
    const response: SynapseApiResponse<PaginatedResults<Team>> = getPage(
      teams,
      searchParams,
    )
    return HttpResponse.json(response, { status: 200 })
  })
}

/** Serves `PUT /team`: saves the team with a new etag */
export function getUpdateTeamHandler(backendOrigin: string) {
  return http.put<never, Team>(
    `${backendOrigin}/repo/v1/team`,
    async ({ request }) => {
      const team = await request.json()
      if (!mockTeamState.teams.getOneById(team.id)) {
        return notFound(`Team id: '${team.id}' does not exist`)
      }
      const updatedTeam = mockTeamState.teams.update(team.id, {
        ...team,
        etag: uniqueId('etag'),
        modifiedOn: new Date().toISOString(),
      })
      return HttpResponse.json(updatedTeam, { status: 200 })
    },
  )
}

/** Serves `DELETE /team/:id` */
export function getDeleteTeamHandler(backendOrigin: string) {
  return http.delete(`${backendOrigin}/repo/v1/team/:teamId`, ({ params }) => {
    const teamId = params.teamId as string
    if (!mockTeamState.teams.getOneById(teamId)) {
      return notFound(`Team id: '${teamId}' does not exist`)
    }
    mockTeamState.teams.delete(teamId)
    return new HttpResponse(null, { status: 204 })
  })
}

/** Serves `GET /team/:id/acl` and `PUT /team/acl` */
export function getTeamAclHandlers(backendOrigin: string) {
  return [
    http.get(`${backendOrigin}/repo/v1/team/:teamId/acl`, ({ params }) => {
      const acl = mockTeamState.acls.getOneById(params.teamId as string)
      if (!acl) {
        return notFound(`No ACL for team ${params.teamId}`)
      }
      return HttpResponse.json(acl, { status: 200 })
    }),
    http.put<never, AccessControlList>(
      `${backendOrigin}/repo/v1/team/acl`,
      async ({ request }) => {
        const acl = await request.json()
        const savedAcl = { ...acl, etag: uniqueId('acl-etag') }
        if (mockTeamState.acls.getOneById(acl.id)) {
          mockTeamState.acls.update(acl.id, savedAcl)
        } else {
          mockTeamState.acls.create(savedAcl)
        }
        return HttpResponse.json(savedAcl, { status: 200 })
      },
    ),
  ]
}

/** Serves `GET /team/:id/openInvitation`: the team's invitations, by offset and limit */
export function getTeamOpenInvitationsHandler(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return http.get(
    `${backendOrigin}/repo/v1/team/:teamId/openInvitation`,
    ({ params, request }) => {
      const teamInvitations = invitations.service.getMany(
        invitation => invitation.teamId === params.teamId,
      )
      const response: SynapseApiResponse<
        PaginatedResults<MembershipInvitation>
      > = getPage(teamInvitations, new URL(request.url).searchParams)
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/** Serves `POST /membershipInvitation`: creates the invitation */
export function getCreateMembershipInvitationHandler(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return http.post<never, MembershipInvitation>(
    `${backendOrigin}/repo/v1/membershipInvitation`,
    async ({ request }) => {
      const invitation = invitations.service.create({
        ...(await request.json()),
        id: uniqueId('invitation'),
        createdOn: new Date().toISOString(),
        createdBy: String(MOCK_USER_ID),
      })
      return HttpResponse.json(invitation, { status: 201 })
    },
  )
}

/**
 * Serves the calls an email invitation makes: `POST /membershipInvitation/:id` (the invitation its signed token
 * names), `GET /membershipInvitation/:id/inviteeVerificationSignedToken` (for the signed-in user) and
 * `PUT /membershipInvitation/:id/inviteeId` (binds it to that user)
 */
export function getEmailInvitationHandlers(
  backendOrigin: string,
  invitations: MockInvitationStore,
) {
  return [
    http.post(
      `${backendOrigin}/repo/v1/membershipInvitation/:invitationId`,
      ({ params }) => {
        const invitation = invitations.service.getOneById(
          params.invitationId as string,
        )
        if (!invitation) {
          return notFound(
            `Membership invitation with ID ${params.invitationId} not found`,
          )
        }
        return HttpResponse.json(invitation, { status: 200 })
      },
    ),
    http.get(
      `${backendOrigin}/repo/v1/membershipInvitation/:invitationId/inviteeVerificationSignedToken`,
      ({ params }) => {
        const response: InviteeVerificationSignedToken = {
          concreteType:
            'org.sagebionetworks.repo.model.InviteeVerificationSignedToken',
          hmac: 'mock-hmac',
          version: 0,
          inviteeId: String(MOCK_USER_ID),
          membershipInvitationId: params.invitationId as string,
        }
        return HttpResponse.json(response, { status: 200 })
      },
    ),
    http.put<{ invitationId: string }, InviteeVerificationSignedToken>(
      `${backendOrigin}/repo/v1/membershipInvitation/:invitationId/inviteeId`,
      async ({ params, request }) => {
        const { inviteeId } = await request.json()
        const invitation = invitations.service.getOneById(params.invitationId)
        if (!invitation) {
          return notFound(
            `Membership invitation with ID ${params.invitationId} not found`,
          )
        }
        invitations.service.update(params.invitationId, {
          ...invitation,
          inviteeId,
          inviteeEmail: undefined,
        })
        return new HttpResponse(null, { status: 200 })
      },
    ),
  ]
}

/** Serves `DELETE /membershipRequest/:id`: removes the request from the mock team state */
export function getDeleteMembershipRequestHandler(backendOrigin: string) {
  return http.delete(
    `${backendOrigin}/repo/v1/membershipRequest/:requestId`,
    ({ params }) => {
      const { openRequests } = mockTeamState
      if (!openRequests.some(request => request.id === params.requestId)) {
        return notFound(`Membership request ${params.requestId} not found`)
      }
      mockTeamState.openRequests = openRequests.filter(
        openRequest => openRequest.id !== params.requestId,
      )
      return new HttpResponse(null, { status: 204 })
    },
  )
}

/** Serves `PUT /teamMember`: adds the user a JoinTeamSignedToken names to its team */
export function getJoinTeamWithSignedTokenHandler(backendOrigin: string) {
  return http.put<never, JoinTeamSignedToken>(
    `${backendOrigin}/repo/v1/teamMember`,
    async ({ request }) => {
      const { teamId, memberId } = await request.json()
      if (!mockTeamState.teams.getOneById(teamId)) {
        return notFound(`Team id: '${teamId}' does not exist`)
      }
      addTeamMember(teamId, memberId)
      const response: ResponseMessage = {
        message: `User ${memberId} has been added to team ${teamId}.`,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

/**
 * The mock team services. They share the mock team state; the invitations are `initialInvitations` when given,
 * otherwise the default mock invitations. {@link resetMockTeamData} restores both.
 */
export default function getAllTeamHandlers(
  backendOrigin: string,
  initialInvitations?: readonly MembershipInvitation[],
) {
  const invitations = initialInvitations
    ? createInvitationStore(initialInvitations)
    : defaultInvitationStore

  return [
    getTeamHandler(backendOrigin),
    getTeamListHandler(backendOrigin),
    getCreateTeamHandler(backendOrigin),
    getUpdateTeamHandler(backendOrigin),
    getDeleteTeamHandler(backendOrigin),
    ...getTeamAclHandlers(backendOrigin),
    getSearchTeamsHandler(backendOrigin),
    getTeamMembershipStatusHandler(backendOrigin),
    getTeamMemberHandler(backendOrigin),
    getSetTeamMemberPermissionHandler(backendOrigin),
    getUpdateTeamMembershipStatusHandler(backendOrigin, invitations),
    getDeleteTeamMemberHandler(backendOrigin),
    getTeamMembersHandler(backendOrigin),
    getTeamMemberCountHandler(backendOrigin),
    getJoinTeamWithSignedTokenHandler(backendOrigin),
    getCreateTeamMembershipRequestHandler(backendOrigin),
    getDeleteMembershipRequestHandler(backendOrigin),
    getOpenInvitationsForUserHandler(backendOrigin, invitations),
    getTeamOpenInvitationsHandler(backendOrigin, invitations),
    getCreateMembershipInvitationHandler(backendOrigin, invitations),
    ...getEmailInvitationHandlers(backendOrigin, invitations),
    getDeleteMembershipInvitationHandler(backendOrigin, invitations),
    getUserTeamIdsHandler(backendOrigin),
    getUserTeamsHandler(backendOrigin),
    getTeamOpenRequestsHandler(backendOrigin),
    getOpenMembershipRequestCountHandler(backendOrigin),
  ]
}
