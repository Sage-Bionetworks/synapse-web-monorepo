import type { WikiWidgetRegistration } from '../WikiWidgetDialogProps'
import { lazy } from 'react'

export const ATTACHMENT_WIDGET_LABEL = 'Attachment'
export const IMAGE_WIDGET_LABEL = 'Image'
export const IMAGE_LINK_WIDGET_LABEL = 'Image Link'
export const VIDEO_WIDGET_LABEL = 'Video'

/** Attachments, images and videos. */
export const MEDIA_WIDGETS: Record<string, WikiWidgetRegistration> = {
  previewattachment: {
    label: ATTACHMENT_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 1,
    Dialog: lazy(() => import('../dialogs/AttachmentWidgetDialog')),
  },
  // SynapseWebClient offered the image editor without wiki attachments only in the forum's editor
  imageLink: {
    label: IMAGE_LINK_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 7,
    gate: 'hiddenFromMenu',
    Dialog: lazy(() => import('../dialogs/ImageLinkWidgetDialog')),
  },
  image: {
    label: IMAGE_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 8,
    Dialog: lazy(() => import('../dialogs/ImageWidgetDialog')),
  },
  video: {
    label: VIDEO_WIDGET_LABEL,
    menu: 'insert',
    menuOrder: 25,
    Dialog: lazy(() => import('../dialogs/VideoWidgetDialog')),
    alsoEdits: ['youtube', 'vimeo'],
  },
}
