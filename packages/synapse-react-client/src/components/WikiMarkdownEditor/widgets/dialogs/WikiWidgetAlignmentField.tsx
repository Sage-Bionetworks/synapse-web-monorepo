import {
  FormControl,
  FormControlProps,
  FormLabel,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material'
import { ReactNode, useId } from 'react'

/** The `align` values SynapseWebClient's button and image editors offered */
export const WIKI_WIDGET_ALIGNMENTS = [
  'None',
  'Left',
  'Center',
  'Right',
] as const
export const DEFAULT_WIKI_WIDGET_ALIGNMENT = 'None'

export type WikiWidgetAlignmentFieldProps = {
  /** The widget's `align` param; a value the buttons don't offer selects none of them */
  value: string
  onChange: (align: string) => void
  margin?: FormControlProps['margin']
}

/** An "Alignment" choice of None, Left, Center or Right, for a widget's `align` param. */
export function WikiWidgetAlignmentField(
  props: WikiWidgetAlignmentFieldProps,
): ReactNode {
  const { value, onChange, margin } = props
  const labelId = useId()
  return (
    <FormControl margin={margin} fullWidth>
      <FormLabel id={labelId}>Alignment</FormLabel>
      <ToggleButtonGroup
        exclusive
        size="small"
        aria-labelledby={labelId}
        value={value}
        onChange={(_e, align: string | null) => {
          // Clicking the selected alignment again keeps it selected.
          if (align) onChange(align)
        }}
      >
        {WIKI_WIDGET_ALIGNMENTS.map(option => (
          <ToggleButton key={option} value={option}>
            {option}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </FormControl>
  )
}
