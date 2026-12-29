import { WIKI_ALIASES } from '@/utils/places/WikiPlaceToken'
import { Box, Button, Typography } from '@mui/material'
import { useId } from 'react'
import MarkdownSynapse from '../Markdown/MarkdownSynapse'
import styles from './WikiMarkdownEditor.module.scss'

export const FORMATTING_GUIDE_TITLE = 'Formatting Guide'

export type WikiFormattingGuideProps = {
  onClose: () => void
}

/** A side panel showing Synapse's markdown formatting guide wiki. */
export function WikiFormattingGuide({ onClose }: WikiFormattingGuideProps) {
  const headingId = useId()
  const { ownerObjectId, ownerObjectType, wikiPageId } =
    WIKI_ALIASES.FormattingGuide
  return (
    <Box
      component="aside"
      aria-labelledby={headingId}
      className={styles.formattingGuide}
    >
      <Box className={styles.formattingGuideHeader}>
        <Typography variant="headline3" id={headingId}>
          {FORMATTING_GUIDE_TITLE}
        </Typography>
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
      </Box>
      <MarkdownSynapse
        ownerId={ownerObjectId}
        wikiId={wikiPageId}
        objectType={ownerObjectType}
      />
    </Box>
  )
}

export default WikiFormattingGuide
