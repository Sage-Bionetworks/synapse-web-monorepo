import { ReactNode } from 'react'
import { IMAGE_LINK_WIDGET_LABEL } from '../registry/media'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { ImageWidgetForm } from './ImageWidgetForm'
import { WikiWidgetDialogShell } from './WikiWidgetDialogShell'

/** Inserts or edits an `imageLink` widget: a Synapse file's image, or a web image as markdown. It never attaches files. */
export default function ImageLinkWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={IMAGE_LINK_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <ImageWidgetForm {...props} widgetType="imageLink" />
    </WikiWidgetDialogShell>
  )
}
