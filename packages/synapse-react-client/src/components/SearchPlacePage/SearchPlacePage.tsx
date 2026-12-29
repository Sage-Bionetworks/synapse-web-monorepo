import PlacePageLayout from '@/components/layout/PlacePageLayout'
import NoSearchResults from '@/assets/icons/NoSearchResults'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import ProfileSearchBar from '@/components/profile/ProfileSearchBar'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import {
  FetchNextPageWhenInViewOptions,
  useFetchNextPageWhenInView,
} from '@/utils/hooks/useFetchNextPageWhenInView'
import { SearchPlace } from '@/utils/places/SearchPlaceToken'
import { Box, Stack, Typography } from '@mui/material'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'

/** The state of the infinite query that loads a search place's results */
export type SearchPlaceQuery = FetchNextPageWhenInViewOptions & {
  isLoading: boolean
  error: SynapseClientError | null
}

export type SearchPlacePageProps<TItem> = {
  /** The page heading, and the document title before the search term unless `getDocumentTitle` titles the page */
  title: string
  /** The document title for the search term; `undefined` leaves the app's default */
  getDocumentTitle?: (searchTerm: string) => string | undefined
  /** The label of the search box */
  searchLabel: string
  /** Shown when the search has no results */
  noResultsText: string
  place: SearchPlace
  /** The path of the search place for the text searched in the search box */
  getSearchPath: (searchText: string) => string
  query: SearchPlaceQuery
  /** The results loaded so far */
  items: TItem[]
  /** Renders an item as keyed list items (`li`) of the results grid */
  renderItem: (item: TItem) => ReactNode
  /** The narrowest a column of the results grid gets, in pixels */
  minColumnWidth: number
}

/** The document title of a search place: its title, then the search term when there is one */
export const getSearchPlacePageTitle = (title: string, searchTerm: string) =>
  searchTerm ? `${title} '${searchTerm}'` : title

/**
 * The page of a search place (`TeamSearch:`, `PeopleSearch:`): a search box that searches at the place for its text,
 * and the results in a grid that loads more as its end comes into view.
 */
export default function SearchPlacePage<TItem>({
  title,
  getDocumentTitle,
  searchLabel,
  noResultsText,
  place,
  getSearchPath,
  query,
  items,
  renderItem,
  minColumnWidth,
}: SearchPlacePageProps<TItem>) {
  const { isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    query
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState(place.searchTerm)
  useDocumentMetadata({
    title: getDocumentTitle
      ? getDocumentTitle(place.searchTerm)
      : getSearchPlacePageTitle(title, place.searchTerm),
  })

  const ref = useFetchNextPageWhenInView({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })

  return (
    <PlacePageLayout header={{ title }} hasCloseContent>
      <Stack spacing={3}>
        <ProfileSearchBar
          fullWidth
          label={searchLabel}
          buttonText="Search"
          value={searchText}
          onChange={setSearchText}
          onSearch={text => {
            void navigate(getSearchPath(text))
          }}
        />
        {error && <ErrorBanner error={error} />}
        {isLoading ? (
          <SynapseSpinner />
        ) : (
          !error &&
          (items.length === 0 ? (
            <Stack sx={{ alignItems: 'center', gap: 2 }}>
              <NoSearchResults sx={{ width: 300 }} />
              <Typography>{noResultsText}</Typography>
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
                  gridTemplateColumns: `repeat(auto-fill, minmax(${minColumnWidth}px, 1fr))`,
                }}
              >
                {items.map(item => renderItem(item))}
              </Box>
              {hasNextPage && (
                <Box ref={ref}>{isFetchingNextPage && <SynapseSpinner />}</Box>
              )}
            </>
          ))
        )}
      </Stack>
    </PlacePageLayout>
  )
}
