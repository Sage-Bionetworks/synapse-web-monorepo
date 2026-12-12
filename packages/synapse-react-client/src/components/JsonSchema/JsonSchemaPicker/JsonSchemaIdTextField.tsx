import { TextField } from '@/components/TextField'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { IconButton } from '@mui/material'
import { useState } from 'react'
import { JsonSchemaPickerModal } from './JsonSchemaPickerModal'

export type JsonSchemaIdTextFieldProps = {
  label: string
  /** The schema's `$id`, e.g. `my.organization-my.schema-1.0.0`. */
  value: string
  onChange: (value: string) => void
  description?: string
  required?: boolean
}

/**
 * A text field for a JSON schema `$id`, with an adornment button that opens a
 * {@link JsonSchemaPickerModal} to select a schema version. Users may also type or paste an `$id`.
 */
export default function JsonSchemaIdTextField(
  props: JsonSchemaIdTextFieldProps,
) {
  const { label, value, onChange, description, required } = props
  const [showPicker, setShowPicker] = useState(false)
  return (
    <>
      <JsonSchemaPickerModal
        open={showPicker}
        onConfirm={selection => {
          onChange(selection.$id ?? '')
          setShowPicker(false)
        }}
        onCancel={() => setShowPicker(false)}
      />
      <TextField
        label={label}
        description={description}
        fullWidth
        required={required}
        value={value}
        onChange={e => onChange(e.target.value)}
        slotProps={{
          input: {
            endAdornment: (
              <IconButton
                aria-label={`Select ${label}`}
                onClick={() => setShowPicker(true)}
              >
                <SearchOutlined />
              </IconButton>
            ),
          },
        }}
      />
    </>
  )
}
