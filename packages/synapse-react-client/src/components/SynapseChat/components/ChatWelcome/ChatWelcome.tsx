import { ButtonBase, Typography } from '@mui/material'
import { getAttachmentLimitations } from '../../utils/attachmentLabels'
import { ChatAttachmentPolicy, ChatEmptyState } from '../../utils/types'
import styles from './ChatWelcome.module.scss'

export const UPLOAD_SUPPORTING_DOCUMENTS_LABEL = 'Upload supporting documents'

export type ChatWelcomeProps = Pick<
  ChatEmptyState,
  'avatar' | 'greeting' | 'orientationText'
> & {
  /** Shows a widget that starts a file upload when clicked. Omit to hide the widget. */
  onUploadClick?: () => void
  /** The limits listed on the upload widget */
  attachmentPolicy: ChatAttachmentPolicy
}

/** Whether ChatWelcome has anything to show for these props */
export function hasChatWelcomeContent({
  avatar,
  greeting,
  orientationText,
  onUploadClick,
}: Omit<ChatWelcomeProps, 'attachmentPolicy'>): boolean {
  return [avatar, greeting, orientationText, onUploadClick].some(Boolean)
}

/**
 * The introduction shown in an empty conversation: the agent's avatar and greeting, a widget for
 * uploading supporting documents with the attachment limits, and orientation text. Each part is
 * shown only when it is set.
 */
export function ChatWelcome({
  avatar,
  greeting,
  orientationText,
  onUploadClick,
  attachmentPolicy,
}: ChatWelcomeProps) {
  return (
    <div className={styles.welcome}>
      {avatar}
      {greeting && (
        <Typography variant="headline3" component="p">
          {greeting}
        </Typography>
      )}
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
      {orientationText && (
        <Typography variant="smallText1">{orientationText}</Typography>
      )}
    </div>
  )
}

export default ChatWelcome
