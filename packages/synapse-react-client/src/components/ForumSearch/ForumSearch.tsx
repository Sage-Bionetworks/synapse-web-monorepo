import NoSearchResults from '@/assets/icons/NoSearchResults'
import { useGetEntity } from '@/synapse-queries/entity/useEntity'
import { useSearchForumInfinite } from '@/synapse-queries/forum/useForum'
import SearchIcon from '@mui/icons-material/Search'
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import { Match } from '@sage-bionetworks/synapse-client'
import { Project } from '@sage-bionetworks/synapse-types'
import { KeyboardEvent, ReactNode, useEffect, useState } from 'react'
import { DiscussionLocation } from '@/utils/places/DiscussionPlaceToken'
import DiscussionSearchResult from '../Forum/DiscussionSearchResult'
import IconSvg from '../IconSvg/IconSvg'
import { displayToast } from '../ToastMessage/ToastMessage'

const NoSearchResultComponent = (): ReactNode => {
  return (
    <Box
      sx={{
        textAlign: 'center',
      }}
    >
      <NoSearchResults sx={{ height: '181px', pt: '40px', pb: '10px' }} />
      <Typography variant="body1">No results with this query</Typography>
      <Typography variant="body1Italic">
        Search the full text of posts, replies, and titles
      </Typography>
    </Box>
  )
}

export type ForumSearchProps = {
  forumId: string
  projectId?: string
  onSearchResultsVisible?: (visible: boolean) => void
  /** The path of a location in this forum; results link to it. Defaults to its Synapse discussion path */
  getPath?: (location: DiscussionLocation) => string
}

export const ForumSearch = (props: ForumSearchProps): ReactNode => {
  const { onSearchResultsVisible } = props
  const [searchInput, setSearchInput] = useState<string>('')
  const [lastSearchTerm, setLastSearchTerm] = useState<string>('')
  const [isShowingResults, setIsShowingResults] = useState(false)

  // The project name is shown only with results, so it is fetched only once they show
  const { data: entity } = useGetEntity<Project>(props.projectId, undefined, {
    enabled: !!props.projectId && isShowingResults,
  })

  const {
    data: infiniteData,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    error,
  } = useSearchForumInfinite(
    props.forumId,
    { searchString: lastSearchTerm },
    { enabled: !!lastSearchTerm },
  )

  useEffect(() => {
    if (error) {
      displayToast(error.reason, 'danger')
    }
  }, [error])

  const searchResults: Match[] =
    infiniteData?.pages.flatMap(page => page.matches ?? []) ?? []

  const noSearchResult =
    !isLoading && lastSearchTerm && searchResults.length == 0

  const onResetSearch = () => {
    setIsShowingResults(false)
    setSearchInput('')
    onSearchResultsVisible?.(false)
  }

  function onSearch() {
    if (!searchInput.trim()) {
      onResetSearch()
      return
    }
    setLastSearchTerm(searchInput)
    setIsShowingResults(true)
    onSearchResultsVisible?.(true)
  }

  return (
    <div className="ForumSearch">
      <div>
        <TextField
          sx={theme => ({
            [theme.breakpoints.down('md')]: {
              width: '100%',
            },
          })}
          type="search"
          placeholder="Search discussions"
          value={searchInput}
          onChange={event => {
            setSearchInput(event.target.value)
          }}
          onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'Enter') {
              onSearch()
            }
          }}
          slotProps={{
            htmlInput: { 'aria-label': 'Search discussions' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
              endAdornment: searchInput && (
                <InputAdornment position="end">
                  <IconButton
                    size={'small'}
                    aria-label="Clear search"
                    onClick={onResetSearch}
                  >
                    <IconSvg icon="clear" wrap={false} />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </div>
      {isShowingResults && (
        <>
          {noSearchResult && (
            <>
              {props.projectId && entity && (
                <Typography variant="body1Italic" className="NoResultsText">
                  No results for &quot;{lastSearchTerm}&quot; in {entity?.name}
                </Typography>
              )}
              <NoSearchResultComponent />
            </>
          )}
          {searchResults && (
            <>
              {props.projectId && !noSearchResult && (
                <Typography
                  variant="body1Italic"
                  className="ResultsText"
                  sx={{
                    my: 2,
                    mx: 1,
                  }}
                >
                  Results for &quot;{lastSearchTerm}&quot; in {entity?.name}:
                </Typography>
              )}
              {searchResults.map(match => (
                <div
                  key={`${match.forumId}-${match.threadId}-${match.replyId}`}
                >
                  <DiscussionSearchResult
                    threadId={match.threadId!}
                    replyId={match.replyId}
                    getPath={props.getPath}
                  />
                </div>
              ))}
            </>
          )}
          {hasNextPage && (
            <Button
              variant="contained"
              color="primary"
              disabled={isFetchingNextPage}
              onClick={() => {
                void fetchNextPage()
              }}
              sx={{
                mx: 1,
                mt: 2,
              }}
            >
              Load more
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export default ForumSearch
