import { Box, Link, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

export type ErrorPlacePageProps = {
  /** What went wrong, as plain text */
  message: string
  /** Where `< Back` goes */
  backHref: string
}

export const ERROR_PLACE_TITLE = 'Error'
export const ERROR_PLACE_BACK_TEXT = '< Back'

/** A page that only reports an error message, with a link back to where the user was */
export default function ErrorPlacePage({
  message,
  backHref,
}: ErrorPlacePageProps) {
  return (
    <Box
      sx={{
        width: '365px',
        maxWidth: '100%',
        mx: 'auto',
        mt: 2,
        minHeight: '400px',
      }}
    >
      <Typography variant="headline1" component="h1" sx={{ mb: 2 }}>
        {ERROR_PLACE_TITLE}
      </Typography>
      <Typography variant="body1" sx={{ fontSize: '1.25rem', mb: 2 }}>
        {message}
      </Typography>
      <Link component={RouterLink} to={backHref}>
        {ERROR_PLACE_BACK_TEXT}
      </Link>
    </Box>
  )
}
