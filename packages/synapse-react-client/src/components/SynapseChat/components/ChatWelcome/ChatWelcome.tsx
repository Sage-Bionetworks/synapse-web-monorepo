import { ButtonBase, Typography } from '@mui/material'
import { ReactNode } from 'react'
import { getAttachmentLimitations } from '../../utils/attachmentLabels'
import { ChatAttachmentPolicy } from '../../utils/types'
import styles from './ChatWelcome.module.scss'

export const UPLOAD_SUPPORTING_DOCUMENTS_LABEL = 'Upload supporting documents'

export type ChatWelcomeContent = {
  avatar?: ReactNode
  title: string
  description: string
}

export type ChatWelcomeProps = ChatWelcomeContent & {
  /** Shows a card that starts a file upload when clicked. Omit to hide the card (i.e. if attachments are not supported). */
  onUploadClick?: () => void
  /** The limits listed on the upload card */
  attachmentPolicy: ChatAttachmentPolicy
}

/**
 * The introduction shown in an empty conversation: the agent's avatar and title, an optional
 * card for uploading supporting documents with the attachment limits, and a description.
 */
export function ChatWelcome({
  avatar,
  title,
  description,
  onUploadClick,
  attachmentPolicy,
}: ChatWelcomeProps) {
  return (
    <div className={styles.welcome}>
      {avatar}
      <Typography variant="headline3" component="p">
        {title}
      </Typography>
      {onUploadClick && (
        <ButtonBase className={styles.uploadCard} onClick={onUploadClick}>
          <Typography
            className={styles.uploadCardTitle}
            variant="body1"
            component="span"
          >
            {UPLOAD_SUPPORTING_DOCUMENTS_LABEL}
          </Typography>
          <Typography
            className={styles.uploadCardLimitations}
            variant="smallText1"
            component="span"
          >
            {getAttachmentLimitations(attachmentPolicy).map(limitation => (
              <span key={limitation}>{limitation}</span>
            ))}
          </Typography>
        </ButtonBase>
      )}
      <Typography variant="smallText1">{description}</Typography>
    </div>
  )
}

export default ChatWelcome
