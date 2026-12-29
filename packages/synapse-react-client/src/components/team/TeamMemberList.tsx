import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useGetTeamMembersInfinite } from '@/synapse-queries/team/useTeamMembersInfinite'
import { useGetUserProfilesWithProfilePicAttached } from '@/synapse-queries/user/useUserBundle'
import { Box, Stack, Typography } from '@mui/material'
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined'
import {
  TeamMember,
  TeamMemberTypeFilterOptions,
} from '@sage-bionetworks/synapse-client'
import { useFetchNextPageWhenInView } from '@/utils/hooks/useFetchNextPageWhenInView'
import { keepPreviousData } from '@tanstack/react-query'
import { useMemo } from 'react'
import TeamMemberCard from './TeamMemberCard'

export const TEAM_MANAGER_LABEL = 'Team Manager'

export type TeamMemberListProps = {
  teamId: string
  memberType: TeamMemberTypeFilterOptions
  /** Whether the viewer manages the team, and so may change its members */
  isAdmin: boolean
  /** Shows only the members whose name starts with this text */
  fragment?: string
}

type TeamMemberPageProps = {
  teamId: string
  members: TeamMember[]
  isAdmin: boolean
}

/** One loaded page of member cards, whose profiles and pictures load in one request */
function TeamMemberPage({ teamId, members, isAdmin }: TeamMemberPageProps) {
  const ownerIds = useMemo(
    () => members.flatMap(member => member.member?.ownerId ?? []),
    [members],
  )
  // While a changed page's profiles load, its previous profiles keep its cards on screen
  const { data: profiles, error } = useGetUserProfilesWithProfilePicAttached(
    ownerIds,
    { placeholderData: keepPreviousData },
  )
  const profileById = useMemo(
    () => new Map(profiles?.list.map(profile => [profile.ownerId, profile])),
    [profiles],
  )

  // An empty page has no profiles to wait for
  if (members.length === 0) {
    return null
  }
  if (error) {
    return (
      <li>
        <ErrorBanner error={error} />
      </li>
    )
  }
  if (!profiles) {
    return (
      <li>
        <SynapseSpinner />
      </li>
    )
  }
  return members.map(member => {
    const userProfile = profileById.get(member.member?.ownerId ?? '')
    if (!userProfile) {
      return null
    }
    return (
      <li key={userProfile.ownerId}>
        <TeamMemberCard
          teamId={teamId}
          teamMember={member}
          userProfile={userProfile}
          isViewerAdmin={isAdmin}
        />
        {member.isAdmin && (
          <Stack
            direction="row"
            sx={{
              gap: 1,
              alignItems: 'center',
              backgroundColor: 'grey.200',
              px: 2,
              py: 0.5,
            }}
          >
            <AdminPanelSettingsOutlined fontSize="small" />
            <Typography variant="smallText1">{TEAM_MANAGER_LABEL}</Typography>
          </Stack>
        )}
      </li>
    )
  })
}

/** A grid of a team's member cards, loading the next page as its end scrolls into view */
export default function TeamMemberList({
  teamId,
  memberType,
  isAdmin,
  fragment,
}: TeamMemberListProps) {
  const params = useMemo(
    // An empty search box lists every member
    () => ({ memberType, fragment: fragment || undefined }),
    [memberType, fragment],
  )
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetTeamMembersInfinite(teamId, params)
  const ref = useFetchNextPageWhenInView({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })

  if (error) {
    return <ErrorBanner error={error} />
  }
  return (
    <>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          p: 0,
          display: 'grid',
          // Two columns, as SynapseWebClient shows members, and one where two cards narrower than 350px would fit; a
          // column never grows wider than the list on a phone
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, max(350px, 40%)), 1fr))',
          columnGap: '38px',
          rowGap: 2.5,
        }}
      >
        {data?.pageParams.map((offset, index) => (
          <TeamMemberPage
            key={String(offset)}
            teamId={teamId}
            members={data.pages[index].results ?? []}
            isAdmin={isAdmin}
          />
        ))}
      </Box>
      {(isLoading || hasNextPage) && (
        <Box ref={ref}>
          <SynapseSpinner />
        </Box>
      )}
    </>
  )
}
