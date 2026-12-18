import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import ProfileSearchBar from '@/components/profile/ProfileSearchBar'
import JoinTeamButton from '@/features/team/components/JoinTeamButton'
import { useGetTeam } from '@/synapse-queries/team/useTeam'
import {
  useGetIsUserMemberOfTeam,
  useGetMembershipStatus,
} from '@/synapse-queries/team/useTeamMembers'
import {
  useGetCurrentUserProfile,
  useIsCurrentUserACTMember,
} from '@/synapse-queries/user/useUserBundle'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Alert, Box, Link, Stack, Typography } from '@mui/material'
import Place from '@mui/icons-material/Place'
import {
  Team,
  TeamMember,
  TeamMemberTypeFilterOptions,
  TeamMembershipStatus,
} from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import DeleteTeamDialog from './DeleteTeamDialog'
import EditTeamDialog from './EditTeamDialog'
import InviteToTeamDialog from './InviteToTeamDialog'
import LeaveTeamDialog from './LeaveTeamDialog'
import TeamActionsMenu from './TeamActionsMenu'
import TeamHeaderBadge from './TeamHeaderBadge'
import TeamMapDialog from './TeamMapDialog'
import TeamMemberList from './TeamMemberList'
import TeamOpenInvitations from './TeamOpenInvitations'
import TeamOpenRequests from './TeamOpenRequests'
import TeamProjectsDialog from './TeamProjectsDialog'
import { getTeamPageTitle } from './teamPageTitles'

export type TeamPageProps = { teamId: string }

export const TEAM_CLOSED_TEXT = 'This team is closed to membership requests.'
export const PUBLIC_JOIN_TEXT =
  'Can be joined without team manager authorization'
export const SHOW_MAP_TEXT = 'Show map'
export const MANAGERS_TITLE = 'Managers'
export const MEMBERS_TITLE = 'Members'
export const FIND_MEMBERS_PLACEHOLDER = 'Find team members'
export const SEARCH_MEMBERS_TEXT = 'Search'

/** A team no one can join or ask to join: new members must be invited */
export function isTeamLockedDown(
  team: Pick<Team, 'canPublicJoin' | 'canRequestMembership'>,
): boolean {
  return !team.canPublicJoin && team.canRequestMembership === false
}

export type TeamViewerStateInput = {
  team: Pick<Team, 'canPublicJoin' | 'canRequestMembership'>
  isSignedIn: boolean
  /** The viewer's membership status; undefined while it loads or for an anonymous viewer */
  status?: Pick<
    TeamMembershipStatus,
    'isMember' | 'hasOpenInvitation' | 'canSendEmail'
  >
  /** The viewer's membership; null if they aren't a member, undefined while it loads */
  teamMember?: Pick<TeamMember, 'isAdmin'> | null
}

export type TeamViewerState = {
  isMember: boolean
  isAdmin: boolean
  isLockedDown: boolean
  showJoin: boolean
  showTeamEmail: boolean
}

/** What the team page shows the viewer, as SynapseWebClient decided it */
export function getTeamViewerState({
  team,
  isSignedIn,
  status,
  teamMember,
}: TeamViewerStateInput): TeamViewerState {
  const isMember = status?.isMember ?? false
  const isLockedDown = isTeamLockedDown(team)
  // A signed-in user's join options wait for their membership status
  const isStatusKnown = !isSignedIn || status !== undefined
  return {
    isMember,
    isAdmin: isMember && Boolean(teamMember?.isAdmin),
    isLockedDown,
    showJoin:
      isStatusKnown &&
      !isMember &&
      (!isLockedDown || Boolean(status?.hasOpenInvitation)),
    showTeamEmail: isSignedIn && Boolean(status?.canSendEmail),
  }
}

type TeamDialog = 'invite' | 'edit' | 'delete' | 'leave' | 'projects' | 'map'

/**
 * A team's page at a `Team:` place: its badge, the viewer's way to join, its managers and members, and for managers its
 * pending requests and invitations.
 */
export default function TeamPage({ teamId }: TeamPageProps) {
  const { isAuthenticated: isSignedIn } = useSynapseContext()
  const { data: team, error: teamError } = useGetTeam(teamId)
  const { data: currentUser } = useGetCurrentUserProfile({
    enabled: isSignedIn,
  })
  // The cache may hold the anonymous user's profile, which has no team membership to ask about
  const userId = isSignedIn ? (currentUser?.ownerId ?? '') : ''
  const { data: status } = useGetMembershipStatus(teamId, userId, {
    enabled: Boolean(userId),
  })
  // Asked alongside the status: a non-member's answer is null
  const { data: teamMember } = useGetIsUserMemberOfTeam(teamId, userId, {
    enabled: Boolean(userId),
  })
  const { data: isACT = false } = useIsCurrentUserACTMember({
    enabled: isSignedIn,
  })
  const [openDialog, setOpenDialog] = useState<TeamDialog | null>(null)
  const [memberSearchText, setMemberSearchText] = useState('')
  const [memberFragment, setMemberFragment] = useState('')
  useDocumentMetadata({ title: team?.name && getTeamPageTitle(team.name) })

  if (teamError) {
    return <ErrorBanner error={teamError} />
  }
  if (!team) {
    return <SynapseSpinner />
  }
  const { isMember, isAdmin, isLockedDown, showJoin, showTeamEmail } =
    getTeamViewerState({ team, isSignedIn, status, teamMember })
  const closeDialog = () => setOpenDialog(null)
  const dialogProps = { team, onClose: closeDialog }

  return (
    <PlacePageLayout
      header={{
        title: (
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            {team.name}
            <TeamActionsMenu
              team={team}
              isMember={isMember}
              isAdmin={isAdmin}
              isACT={isACT}
              onInvite={() => setOpenDialog('invite')}
              onEdit={() => setOpenDialog('edit')}
              onDelete={() => setOpenDialog('delete')}
              onLeave={() => setOpenDialog('leave')}
              onShowProjects={() => setOpenDialog('projects')}
            />
          </Stack>
        ),
      }}
    >
      <Stack sx={{ gap: 2.5 }}>
        <TeamHeaderBadge team={team} showTeamEmail={showTeamEmail} />
        {team.canPublicJoin && (
          <Typography variant="body1" sx={{ fontStyle: 'italic' }}>
            {PUBLIC_JOIN_TEXT}
          </Typography>
        )}
        <Box>
          <Link
            component="button"
            onClick={() => setOpenDialog('map')}
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
          >
            <Place fontSize="small" />
            {SHOW_MAP_TEXT}
          </Link>
        </Box>
        {showJoin && (
          <Box>
            <JoinTeamButton teamId={teamId} />
          </Box>
        )}
        {isLockedDown && <Alert severity="info">{TEAM_CLOSED_TEXT}</Alert>}
        {isAdmin && (
          <>
            <TeamOpenInvitations teamId={teamId} />
            <TeamOpenRequests teamId={teamId} />
          </>
        )}
        <Typography variant="headline3" component="h3">
          {MANAGERS_TITLE}
        </Typography>
        <TeamMemberList
          teamId={teamId}
          memberType={TeamMemberTypeFilterOptions.ADMIN}
          isAdmin={isAdmin}
        />
        <Stack
          direction="row"
          sx={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Typography variant="headline3" component="h3">
            {MEMBERS_TITLE}
          </Typography>
          <ProfileSearchBar
            label={FIND_MEMBERS_PLACEHOLDER}
            buttonText={SEARCH_MEMBERS_TEXT}
            value={memberSearchText}
            onChange={setMemberSearchText}
            onSearch={setMemberFragment}
          />
        </Stack>
        <TeamMemberList
          teamId={teamId}
          memberType={TeamMemberTypeFilterOptions.MEMBER}
          isAdmin={isAdmin}
          fragment={memberFragment}
        />
      </Stack>
      <TeamMapDialog
        teamId={teamId}
        teamName={team.name}
        open={openDialog === 'map'}
        onClose={closeDialog}
      />
      <InviteToTeamDialog {...dialogProps} open={openDialog === 'invite'} />
      <EditTeamDialog {...dialogProps} open={openDialog === 'edit'} />
      <DeleteTeamDialog {...dialogProps} open={openDialog === 'delete'} />
      <LeaveTeamDialog {...dialogProps} open={openDialog === 'leave'} />
      <TeamProjectsDialog {...dialogProps} open={openDialog === 'projects'} />
    </PlacePageLayout>
  )
}
