import ChevronRight from '@mui/icons-material/ChevronRight'
import { Chip, Stack } from '@mui/material'
import styles from './SuggestedPrompts.module.scss'

export type SuggestedPromptsProps = {
  prompts: string[]
  /** Called with the prompt the user clicks */
  onSelect: (prompt: string) => void
  disabled?: boolean
  /**
   * Shows the prompts as stacked pills whose text wraps, instead of a row of outlined chips.
   * @default false
   */
  refreshedDesign?: boolean
}

/** Prompt suggestions the user can click to fill in the composer */
export function SuggestedPrompts({
  prompts,
  onSelect,
  disabled = false,
  refreshedDesign = false,
}: SuggestedPromptsProps) {
  if (refreshedDesign) {
    return (
      <div className={styles.pills}>
        {prompts.map(prompt => (
          <Chip
            key={prompt}
            className={styles.pill}
            label={
              <span className={styles.pillLabel}>
                {prompt}
                <ChevronRight className={styles.pillChevron} />
              </span>
            }
            onClick={() => onSelect(prompt)}
            disabled={disabled}
          />
        ))}
      </div>
    )
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ pt: '8px', flexWrap: 'wrap', gap: 1 }}
    >
      {prompts.map(prompt => (
        <Chip
          key={prompt}
          label={prompt}
          variant="outlined"
          onClick={() => onSelect(prompt)}
          disabled={disabled}
          sx={{ cursor: 'pointer' }}
        />
      ))}
    </Stack>
  )
}

export default SuggestedPrompts
