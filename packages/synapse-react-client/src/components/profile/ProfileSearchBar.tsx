import Search from '@mui/icons-material/Search'
import { Box, Button, TextField } from '@mui/material'
import classNames from 'classnames'
import styles from './ProfileSearchBar.module.scss'

export type ProfileSearchBarProps = {
  /** The box's placeholder and accessible name */
  label: string
  buttonText: string
  value: string
  onChange: (value: string) => void
  /** Called with the box's text when the button is pressed or Enter is typed in the box */
  onSearch: (value: string) => void
  /** Grow the box to fill the row it is in */
  fullWidth?: boolean
}

/**
 * A search landmark of a text box with its search button joined to the box's right edge, as the profile's Projects and
 * Teams areas show them
 */
export default function ProfileSearchBar({
  label,
  buttonText,
  value,
  onChange,
  onSearch,
  fullWidth = false,
}: ProfileSearchBarProps) {
  return (
    <Box
      component="form"
      role="search"
      className={classNames(styles.searchBar, fullWidth && styles.fullWidth)}
      onSubmit={event => {
        event.preventDefault()
        onSearch(value)
      }}
    >
      <TextField
        className={styles.field}
        size="small"
        placeholder={label}
        slotProps={{ htmlInput: { 'aria-label': label } }}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
      <Button
        className={styles.button}
        type="submit"
        variant="text"
        startIcon={<Search />}
      >
        {buttonText}
      </Button>
    </Box>
  )
}
