import Search from '@mui/icons-material/Search'
import { Button, Stack, TextField } from '@mui/material'

export type ProfileSearchBarProps = {
  /** The box's placeholder and accessible name */
  label: string
  buttonText: string
  value: string
  onChange: (value: string) => void
  /** Called with the box's text when the button is pressed or Enter is typed in the box */
  onSearch: (value: string) => void
}

/** A search landmark of a text box and a search button, as the profile's Projects and Teams areas show them */
export default function ProfileSearchBar({
  label,
  buttonText,
  value,
  onChange,
  onSearch,
}: ProfileSearchBarProps) {
  return (
    <Stack
      component="form"
      role="search"
      direction="row"
      spacing={1}
      onSubmit={event => {
        event.preventDefault()
        onSearch(value)
      }}
    >
      <TextField
        size="small"
        placeholder={label}
        slotProps={{ htmlInput: { 'aria-label': label } }}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
      <Button type="submit" variant="outlined" startIcon={<Search />}>
        {buttonText}
      </Button>
    </Stack>
  )
}
