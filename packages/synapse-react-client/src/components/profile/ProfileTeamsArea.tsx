import { ErrorBanner } from '@/components/error/ErrorBanner'
import ProfileSearchBar from '@/components/profile/ProfileSearchBar'
import { TeamAvatarIcon } from '@/components/UserOrTeamBadge/useUserOrTeam'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { CreateTeamDialog } from '@/features/team/components/CreateTeamDialog'
import OpenInvitationsToUserCard from '@/features/team/invitation/components/OpenInvitationsToUserCard'
import {
  useGetOpenMembershipRequestCount,
  useGetTeamOpenRequestCount,
} from '@/synapse-queries/team/useTeamOpenRequestCount'
import { useGetUserTeamsByNameInfinite } from '@/synapse-queries/user/useGetUserTeamIds'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { getTeamSearchPath } from '@/utils/places/TeamSearchPlaceToken'
import Add from '@mui/icons-material/Add'
import {
  Box,
  Button,
  Chip,
  Link,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { useEffect, useState } from 'react'
import { useInView } from 'react-intersection-observer'
import { Link as RouterLink, useNavigate } from 'react-router'

export const PENDING_JOIN_REQUESTS_TOOLTIP = 'Team has a pending join request'
export const EMPTY_TEAMS_TEXT = '— Empty'

export type ProfileTeamsAreaProps = {
  userId: string
  /** The text of the "Team name" box; the page owns it so its banner searches the same text */
  searchText: string
  onSearchTextChange: (searchText: string) => void
}

function TeamRow({
  team,
  hasOpenRequests,
}: {
  team: Team
  /** Whether any team the user manages has open requests; when none do, no team's count is requested */
  hasOpenRequests: boolean
}) {
  // Only team managers may read a team's open requests; everyone else gets a 403, which shows nothing
  const { data: openRequestCount } = useGetTeamOpenRequestCount(team.id!, {
    enabled: hasOpenRequests,
  })
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <Link
        component={RouterLink}
        to={getPlacePath('Team', team.id!)}
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
      >
        <TeamAvatarIcon ownerId={team.id!} isPublicGroup={false} />
        {team.name}
      </Link>
      {hasOpenRequests && openRequestCount != null && openRequestCount > 0 && (
        <Tooltip title={PENDING_JOIN_REQUESTS_TOOLTIP}>
          <Chip size="small" color="primary" label={openRequestCount} />
        </Tooltip>
      )}
    </Stack>
  )
}

/** The signed-in user's teams area: team search, team creation, pending invitations and their teams by name */
export default function ProfileTeamsArea({
  userId,
  searchText,
  onSearchTextChange,
}: ProfileTeamsAreaProps) {
  const navigate = useNavigate()
  const [isCreateTeamDialogOpen, setIsCreateTeamDialogOpen] = useState(false)
  const { ref, inView } = useInView()
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetUserTeamsByNameInfinite(userId)
  const { data: openRequestCount = 0 } = useGetOpenMembershipRequestCount()

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage()
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage])

  const teams = data?.pages.flatMap(page => page.teams) ?? []

  return (
    <Stack spacing={3}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
        <ProfileSearchBar
          label="Team name"
          buttonText="Search All Teams"
          value={searchText}
          onChange={onSearchTextChange}
          onSearch={text => {
            void navigate(getTeamSearchPath(text))
          }}
        />
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setIsCreateTeamDialogOpen(true)}
        >
          Create a New Team
        </Button>
      </Stack>
      <CreateTeamDialog
        open={isCreateTeamDialogOpen}
        onClose={() => setIsCreateTeamDialogOpen(false)}
        onCreated={team => {
          void navigate(getPlacePath('Team', team.id))
        }}
      />
      <OpenInvitationsToUserCard cardProps={{ sx: { p: 2 } }} />
      {error && <ErrorBanner error={error} />}
      {isLoading ? (
        <SynapseSpinner />
      ) : (
        !error &&
        (teams.length === 0 ? (
          <Typography variant="smallText1" sx={{ color: 'grey.700' }}>
            {EMPTY_TEAMS_TEXT}
          </Typography>
        ) : (
          <Stack sx={{ gap: 1 }}>
            {teams.map(team => (
              <TeamRow
                key={team.id}
                team={team}
                hasOpenRequests={openRequestCount > 0}
              />
            ))}
            {hasNextPage && (
              <Box ref={ref}>{isFetchingNextPage && <SynapseSpinner />}</Box>
            )}
          </Stack>
        ))
      )}
    </Stack>
  )
}
