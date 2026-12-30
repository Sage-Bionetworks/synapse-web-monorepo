import NoSearchResults from '@/assets/icons/NoSearchResults'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import ProfileSearchBar from '@/components/profile/ProfileSearchBar'
import { TeamAvatarIcon } from '@/components/UserOrTeamBadge/useUserOrTeam'
import { useSearchTeamsInfinite } from '@/synapse-queries/team/useTeam'
import { useGetTeamMemberCount } from '@/synapse-queries/team/useTeamMembers'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import {
  getTeamSearchPath,
  TeamSearchPlace,
} from '@/utils/places/TeamSearchPlaceToken'
import { Box, Card, Link, Stack, Typography } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { useState } from 'react'
import { useFetchNextPageWhenInView } from '@/utils/hooks/useFetchNextPageWhenInView'
import { Link as RouterLink, useNavigate } from 'react-router'

export type TeamSearchPageProps = { place: TeamSearchPlace }

export const TEAM_SEARCH_TITLE = 'Team Search'
export const FIND_TEAMS_LABEL = 'Find teams'
export const NO_TEAMS_FOUND_TEXT = 'No teams found.'

export const getTeamSearchPageTitle = (term: string) =>
  term ? `${TEAM_SEARCH_TITLE} '${term}'` : TEAM_SEARCH_TITLE

function TeamSearchResultCard({ team }: { team: Team }) {
  const { data: memberCount } = useGetTeamMemberCount(team.id!)
  return (
    <Card component="li" sx={{ p: 2, display: 'flex', gap: 2 }}>
      <TeamAvatarIcon
        ownerId={team.id!}
        isPublicGroup={false}
        avatarSize="LARGE"
      />
      <Stack sx={{ minWidth: 0 }}>
        <Link component={RouterLink} to={getPlacePath('Team', team.id!)}>
          {team.name}
        </Link>
        {memberCount?.count != null && (
          <Typography variant="smallText1" sx={{ color: 'grey.700' }}>
            {`${memberCount.count} ${memberCount.count === 1 ? 'Member' : 'Members'}`}
          </Typography>
        )}
      </Stack>
    </Card>
  )
}

/** Searches all teams by name, listing every match as a card and loading more as the end of the list comes into view */
export default function TeamSearchPage({ place }: TeamSearchPageProps) {
  const { searchTerm, start } = place
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState(searchTerm)
  useDocumentMetadata({ title: getTeamSearchPageTitle(searchTerm) })

  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSearchTeamsInfinite(searchTerm, start)

  const ref = useFetchNextPageWhenInView({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })

  const teams = data?.pages.flatMap(page => page.results ?? []) ?? []

  return (
    <Stack spacing={3} sx={{ py: 3 }}>
      <Typography variant="headline1" component="h1">
        {TEAM_SEARCH_TITLE}
      </Typography>
      <ProfileSearchBar
        label={FIND_TEAMS_LABEL}
        buttonText="Search"
        value={searchText}
        onChange={setSearchText}
        onSearch={text => {
          void navigate(getTeamSearchPath(text))
        }}
      />
      {error && <ErrorBanner error={error} />}
      {isLoading ? (
        <SynapseSpinner />
      ) : (
        !error &&
        (teams.length === 0 ? (
          <Stack sx={{ alignItems: 'center', gap: 2 }}>
            <NoSearchResults sx={{ width: 300 }} />
            <Typography>{NO_TEAMS_FOUND_TEXT}</Typography>
          </Stack>
        ) : (
          <>
            <Box
              component="ul"
              sx={{
                listStyle: 'none',
                m: 0,
                p: 0,
                display: 'grid',
                gap: 2,
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              }}
            >
              {teams.map(team => (
                <TeamSearchResultCard key={team.id} team={team} />
              ))}
            </Box>
            {hasNextPage && (
              <Box ref={ref}>{isFetchingNextPage && <SynapseSpinner />}</Box>
            )}
          </>
        ))
      )}
    </Stack>
  )
}
