import SearchPlacePage, {
  getSearchPlacePageTitle,
} from '@/components/SearchPlacePage/SearchPlacePage'
import { TeamAvatarIcon } from '@/components/UserOrTeamBadge/useUserOrTeam'
import { useSearchTeamsInfinite } from '@/synapse-queries/team/useTeam'
import { useGetTeamMemberCount } from '@/synapse-queries/team/useTeamMembers'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import {
  getTeamSearchPath,
  TeamSearchPlace,
} from '@/utils/places/TeamSearchPlaceToken'
import { Card, Link, Stack, Typography } from '@mui/material'
import { Team } from '@sage-bionetworks/synapse-client'
import { Link as RouterLink } from 'react-router'

export type TeamSearchPageProps = { place: TeamSearchPlace }

export const TEAM_SEARCH_TITLE = 'Team Search'
export const FIND_TEAMS_LABEL = 'Find teams'
export const NO_TEAMS_FOUND_TEXT = 'No teams found.'

export const getTeamSearchPageTitle = (term: string) =>
  getSearchPlacePageTitle(TEAM_SEARCH_TITLE, term)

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
  const query = useSearchTeamsInfinite(place.searchTerm, place.start)
  const teams = query.data?.pages.flatMap(page => page.results ?? []) ?? []

  return (
    <SearchPlacePage
      title={TEAM_SEARCH_TITLE}
      searchLabel={FIND_TEAMS_LABEL}
      noResultsText={NO_TEAMS_FOUND_TEXT}
      place={place}
      getSearchPath={getTeamSearchPath}
      query={query}
      items={teams}
      renderItem={team => <TeamSearchResultCard key={team.id} team={team} />}
      minColumnWidth={280}
    />
  )
}
