import SearchIcon from '@mui/icons-material/Search'
import {
  Button,
  IconButton,
  Stack,
  TextField,
  TextFieldProps,
} from '@mui/material'
import { ReactNode } from 'react'

export type WikiWidgetEntityIdFieldProps = {
  /** The field's label; with `hideLabel`, only its accessible name */
  label: string
  value: string
  /** Opens the entity finder that fills in the field */
  onFind: () => void
  /** Text of an outlined Find button; without it, the button is a search icon named `findButtonLabel` */
  findButtonText?: string
  /** Accessible name of the search icon button; default `Find <label>` */
  findButtonLabel?: string
  placeholder?: string
  /** Shown between the field and the Find button, e.g. a help popover */
  help?: ReactNode
  size?: TextFieldProps['size']
  margin?: TextFieldProps['margin']
  /** For a field whose table column already labels it */
  hideLabel?: boolean
}

/** A read-only Synapse entity (ID or name) that the user fills in with the entity finder. */
export function WikiWidgetEntityIdField(
  props: WikiWidgetEntityIdFieldProps,
): ReactNode {
  const {
    label,
    value,
    onFind,
    findButtonText,
    findButtonLabel = `Find ${label}`,
    placeholder,
    help,
    size,
    margin = 'normal',
    hideLabel = false,
  } = props
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
      <TextField
        label={hideLabel ? undefined : label}
        placeholder={placeholder}
        value={value}
        fullWidth
        size={size}
        margin={margin}
        slotProps={{
          input: { readOnly: true },
          htmlInput: hideLabel ? { 'aria-label': label } : undefined,
          // A placeholder only shows with the label above the field.
          inputLabel: placeholder === undefined ? undefined : { shrink: true },
        }}
      />
      {help}
      {findButtonText === undefined ? (
        <IconButton aria-label={findButtonLabel} onClick={onFind}>
          <SearchIcon />
        </IconButton>
      ) : (
        <Button
          variant="outlined"
          startIcon={<SearchIcon />}
          onClick={onFind}
          sx={{ flexShrink: 0, minWidth: 150 }}
        >
          {findButtonText}
        </Button>
      )}
    </Stack>
  )
}
