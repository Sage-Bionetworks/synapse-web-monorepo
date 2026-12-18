import OpenInFull from '@mui/icons-material/OpenInFull'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material'
import { ReactNode, useState } from 'react'
import styles from './EntityAreas.module.scss'

export const CLOSE_EXPANDED_SECTION_TEXT = 'Close'

/** The label of the button that shows a section full screen */
export function getExpandSectionLabel(title: string): string {
  return `Expand ${title}`
}

export type ExpandableSectionProps = {
  title: string
  /** The section's content: `expanded` is true while it is shown full screen */
  children: (expanded: boolean) => ReactNode
}

/** A titled section of a tab that the user may show full screen, in place of where it is in the tab */
export default function ExpandableSection({
  title,
  children,
}: ExpandableSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const expandLabel = getExpandSectionLabel(title)
  return (
    <section className={styles.section} aria-label={title}>
      <Box className={styles.sectionHeader}>
        <Typography component="h4" className={styles.sectionTitle}>
          {title}
        </Typography>
        <Tooltip title={expandLabel}>
          <IconButton
            aria-label={expandLabel}
            size="small"
            onClick={() => setIsExpanded(true)}
          >
            <OpenInFull fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      {/* Shown in one place at a time, so the content isn't rendered, and its data fetched, twice */}
      {!isExpanded && children(false)}
      <Dialog fullScreen open={isExpanded} onClose={() => setIsExpanded(false)}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>{isExpanded && children(true)}</DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setIsExpanded(false)}>
            {CLOSE_EXPANDED_SECTION_TEXT}
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  )
}
