import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import SearchPlacePage from '@/components/SearchPlacePage/SearchPlacePage'
import UserCard from '@/components/UserCard/UserCard'
import { useGetUserProfilesWithProfilePicAttached } from '@/synapse-queries/user/useUserBundle'
import { useSearchUserGroupHeadersInfinite } from '@/synapse-queries/user/useUserGroupHeader'
import {
  getPeopleSearchPath,
  PeopleSearchPlace,
} from '@/utils/places/PeopleSearchPlaceToken'
import { MEDIUM_USER_CARD } from '@/utils/SynapseConstants'
import { Box } from '@mui/material'
import { TypeFilter } from '@sage-bionetworks/synapse-client'
import { UserProfile } from '@sage-bionetworks/synapse-types'
import { ReactNode, useMemo } from 'react'

export type PeopleSearchPageProps = { place: PeopleSearchPlace }

export const PEOPLE_SEARCH_TITLE = 'People Search'
export const FIND_PEOPLE_LABEL = 'Find people'
export const NO_PEOPLE_FOUND_TEXT = 'No people found.'

/** The individuals of one loaded page of search results */
type PeopleSearchResultsPage = {
  /** The page's place among the pages loaded, which only ever grow at the end */
  pageIndex: number
  ownerIds: string[]
}

/** A grid row of its own, for the state of a whole results page */
function ResultsPageStatus({ children }: { children: ReactNode }) {
  return (
    <Box component="li" sx={{ gridColumn: '1 / -1' }}>
      {children}
    </Box>
  )
}

/** One page of search results as user cards, whose profiles (and pictures) are fetched in one request */
function PeopleSearchResultsPageCards({ ownerIds }: { ownerIds: string[] }) {
  const { data, isLoading, error } =
    useGetUserProfilesWithProfilePicAttached(ownerIds)

  const profiles = useMemo(() => {
    const profilesById = new Map(
      data?.list.map(profile => [profile.ownerId, profile]),
    )
    return ownerIds
      .map(ownerId => profilesById.get(ownerId))
      .filter((profile): profile is UserProfile => profile != null)
  }, [data, ownerIds])

  if (isLoading) {
    return (
      <ResultsPageStatus>
        <SynapseSpinner />
      </ResultsPageStatus>
    )
  }
  if (error) {
    return (
      <ResultsPageStatus>
        <ErrorBanner error={error} />
      </ResultsPageStatus>
    )
  }
  return profiles.map(profile => (
    <li key={profile.ownerId}>
      <UserCard
        userProfile={profile}
        preSignedURL={profile.clientPreSignedURL}
        size={MEDIUM_USER_CARD}
      />
    </li>
  ))
}

/** Searches users by name prefix, listing every match as a card and loading more as the end of the list comes into view */
export default function PeopleSearchPage({ place }: PeopleSearchPageProps) {
  const query = useSearchUserGroupHeadersInfinite(
    place.searchTerm,
    TypeFilter.USERS_ONLY,
    place.start,
  )
  const { data } = query

  const resultsPages = useMemo((): PeopleSearchResultsPage[] => {
    if (!data) {
      return []
    }
    return data.pages
      .map((page, pageIndex) => ({
        pageIndex,
        ownerIds: (page.children ?? []).flatMap(header =>
          header.isIndividual && header.ownerId ? [header.ownerId] : [],
        ),
      }))
      .filter(page => page.ownerIds.length > 0)
  }, [data])

  return (
    <SearchPlacePage
      title={PEOPLE_SEARCH_TITLE}
      searchLabel={FIND_PEOPLE_LABEL}
      noResultsText={NO_PEOPLE_FOUND_TEXT}
      place={place}
      getSearchPath={getPeopleSearchPath}
      query={query}
      items={resultsPages}
      renderItem={page => (
        <PeopleSearchResultsPageCards
          key={page.pageIndex}
          ownerIds={page.ownerIds}
        />
      )}
      minColumnWidth={320}
    />
  )
}
