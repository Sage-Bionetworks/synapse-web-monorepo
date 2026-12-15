import NoSearchResults from '@/assets/icons/NoSearchResults'
import { Box } from '@mui/material'

export default function SearchResultsNotFound() {
  return (
    <Box sx={{ textAlign: 'center' }}>
      <NoSearchResults
        className="no-search-results"
        sx={{ display: 'block', height: '181px', pt: '40px', pb: '10px' }}
      />
      <h4>No Matching Results</h4>
      <p>Try checking the spelling or removing filters.</p>
    </Box>
  )
}
