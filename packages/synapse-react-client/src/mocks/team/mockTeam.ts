import { ACT_TEAM_ID } from '@/utils/SynapseConstants'
import {
  ACCESS_TYPE,
  AccessControlList,
  MembershipInvitation,
  MembershipRequest,
  Team,
  TeamMember,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-types'
import { uniqueId } from 'lodash-es'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
  mockUserGroupHeader,
  mockUserGroupHeader2,
  mockUserGroupHeader3,
  MockUserOrTeamData,
} from '../user/mock_user_profile'

export const MOCK_TEAM_ID = 987654
export const MOCK_TEAM_ID_2 = 987655
export const MOCK_TEAM_ID_3 = 987656
export const MOCK_TEAM_ID_4 = 987657
export const MOCK_TEAM_ID_5 = 987658
export const MOCK_CHALLENGE_PARTICIPANT_TEAM_ID = 987659

export const mockTeamData: Readonly<Team> = {
  id: String(MOCK_TEAM_ID),
  name: 'Mock Team',
  description: 'A team that already has super cool fake users',
  icon: '',
  canPublicJoin: true,
  canRequestMembership: true,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockTeamData2: Readonly<Team> = {
  id: String(MOCK_TEAM_ID_2),
  name: 'Mock team public can join',
  description: 'A team for fake users to join',
  icon: '',
  canPublicJoin: true,
  canRequestMembership: false,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockTeamData3: Readonly<Team> = {
  id: String(MOCK_TEAM_ID_3),
  name: 'Mock team public can request to join',
  description: 'A team for fake users to request to join',
  icon: '',
  canPublicJoin: false,
  canRequestMembership: true,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockTeamData4: Readonly<Team> = {
  id: String(MOCK_TEAM_ID_4),
  name: 'Mock team with open invitation',
  description: 'A team that fake users have been invited to join',
  icon: '',
  canPublicJoin: false,
  canRequestMembership: false,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockTeamData5: Readonly<Team> = {
  id: String(MOCK_TEAM_ID_5),
  name: 'Mock team with open request',
  description: 'A team that fake users have already requested to join',
  icon: '',
  canPublicJoin: false,
  canRequestMembership: true,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockChallengeParticipantTeamData: Readonly<Team> = {
  id: String(MOCK_CHALLENGE_PARTICIPANT_TEAM_ID),
  name: 'Mock team with open invitation',
  description: 'A team that users must join to participate in the challenge',
  icon: '',
  canPublicJoin: true,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockActTeam: Readonly<Team> = {
  id: String(ACT_TEAM_ID),
  name: 'Mock Synapse ACT',
  description: 'Same hard-coded ID as the ACT, but this is a mocked version',
  icon: '',
  canPublicJoin: false,
  etag: 'f29b79d6-5b63-4641-93c7-30d954b4328c',
  createdOn: '2013-11-02T01:01:18.373Z',
  modifiedOn: '2019-01-31T20:34:40.057Z',
  createdBy: String(MOCK_USER_ID),
  modifiedBy: String(MOCK_USER_ID_2),
}

export const mockTeams: readonly Readonly<Team>[] = [
  mockTeamData,
  mockTeamData2,
  mockTeamData3,
  mockTeamData4,
  mockTeamData5,
  mockChallengeParticipantTeamData,
  mockActTeam,
]

export const mockTeamUserGroups: MockUserOrTeamData[] = mockTeams.map(team => ({
  id: parseInt(team.id),
  userProfile: null,
  userBundle: null,
  userGroupHeader: {
    ownerId: String(team.id),
    userName: team.name,
    isIndividual: false,
  },
}))

export const mockTeamMembershipStatuses: readonly Readonly<TeamMembershipStatus>[] =
  [
    {
      teamId: mockTeamData.id,
      userId: String(MOCK_USER_ID),
      isMember: true,
      hasOpenInvitation: false,
      hasOpenRequest: false,
      canJoin: true,
      membershipApprovalRequired: true,
      hasUnmetAccessRequirement: false,
      canSendEmail: true,
    },
    {
      teamId: mockTeamData2.id,
      userId: String(MOCK_USER_ID),
      isMember: false,
      hasOpenInvitation: false,
      hasOpenRequest: false,
      canJoin: true,
      membershipApprovalRequired: false,
      hasUnmetAccessRequirement: false,
      canSendEmail: false,
    },
    {
      teamId: mockTeamData3.id,
      userId: String(MOCK_USER_ID),
      isMember: false,
      hasOpenInvitation: false,
      hasOpenRequest: false,
      canJoin: false,
      membershipApprovalRequired: true,
      hasUnmetAccessRequirement: false,
      canSendEmail: false,
    },
    {
      teamId: mockTeamData4.id,
      userId: String(MOCK_USER_ID),
      isMember: false,
      hasOpenInvitation: true,
      hasOpenRequest: false,
      canJoin: false,
      membershipApprovalRequired: true,
      hasUnmetAccessRequirement: false,
      canSendEmail: false,
    },
    {
      teamId: mockTeamData5.id,
      userId: String(MOCK_USER_ID),
      isMember: false,
      hasOpenInvitation: false,
      hasOpenRequest: true,
      canJoin: false,
      membershipApprovalRequired: true,
      hasUnmetAccessRequirement: false,
      canSendEmail: false,
    },
  ]

export const mockTeamMembershipInvitations: readonly Readonly<MembershipInvitation>[] =
  [
    {
      id: uniqueId(),
      createdOn: new Date().toISOString(),
      createdBy: String(MOCK_USER_ID_2),
      teamId: mockTeamData4.id,
      inviteeId: String(MOCK_USER_ID),
      message:
        'Come join my cool team so we can submit to the challenge together!',
    },
    {
      id: '8001',
      createdOn: '2024-02-01T21:11:59.000Z',
      createdBy: String(MOCK_USER_ID),
      teamId: mockTeamData.id,
      inviteeId: String(MOCK_USER_ID_2),
      message: 'Please join Mock Team',
    },
    {
      id: '8002',
      createdOn: '2024-02-02T21:11:59.000Z',
      createdBy: String(MOCK_USER_ID),
      teamId: mockTeamData.id,
      inviteeEmail: 'invitee@example.com',
    },
  ]

/** Requests to join {@link mockTeamData}, the team {@link MOCK_USER_ID} belongs to */
export const mockTeamOpenRequests: readonly Readonly<MembershipRequest>[] = [
  {
    id: '7001',
    teamId: mockTeamData.id,
    userId: String(MOCK_USER_ID_2),
    message: 'Please let me join',
    createdOn: '2024-01-04T21:11:59.000Z',
    createdBy: String(MOCK_USER_ID_2),
  },
  {
    id: '7002',
    teamId: mockTeamData.id,
    userId: String(MOCK_USER_ID_3),
    createdOn: '2024-01-05T21:11:59.000Z',
    createdBy: String(MOCK_USER_ID_3),
  },
]

/** The members of the mock teams: {@link MOCK_USER_ID} manages {@link mockTeamData}, the others are in {@link mockTeamData2} */
export const mockTeamMembers: readonly Readonly<TeamMember>[] = [
  { teamId: mockTeamData.id, member: mockUserGroupHeader, isAdmin: true },
  { teamId: mockTeamData2.id, member: mockUserGroupHeader2, isAdmin: true },
  { teamId: mockTeamData2.id, member: mockUserGroupHeader3, isAdmin: false },
]

/** The access control list of {@link mockTeamData}: its manager may do anything */
export const mockTeamAcl: Readonly<AccessControlList> = {
  id: mockTeamData.id,
  etag: 'acl-etag',
  resourceAccess: [
    {
      principalId: MOCK_USER_ID,
      accessType: [
        ACCESS_TYPE.READ,
        ACCESS_TYPE.UPDATE,
        ACCESS_TYPE.DELETE,
        ACCESS_TYPE.TEAM_MEMBERSHIP_UPDATE,
        ACCESS_TYPE.SEND_MESSAGE,
      ],
    },
  ],
}
