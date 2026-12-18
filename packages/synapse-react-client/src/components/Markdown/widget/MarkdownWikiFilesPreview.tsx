import { Typography } from '@mui/material'
import styles from './MarkdownWikiFilesPreview.module.scss'
import { useWikiPageAttachmentLinks } from './useWikiPageAttachmentLinks'
import { WikiAttachmentLink } from './WikiAttachmentLink'

export const WIKI_ATTACHMENTS_HEADING = 'Wiki Attachments'

/**
 * The `wikifilepreview` widget: a tile for each file attached to the wiki page, linking to its download and showing
 * its preview image, or its name when it has none.
 */
export default function MarkdownWikiFilesPreview() {
  const attachments = useWikiPageAttachmentLinks()
  if (!attachments) {
    return null
  }
  return (
    <div>
      <Typography variant="headline3" component="h5">
        {WIKI_ATTACHMENTS_HEADING}
      </Typography>
      <div className={styles.tiles}>
        {attachments.map(attachment => (
          <WikiAttachmentLink
            key={attachment.fileHandle.id}
            attachment={attachment}
            showPreview
            className={styles.tile}
            imageClassName={styles.previewImage}
          />
        ))}
      </div>
    </div>
  )
}
