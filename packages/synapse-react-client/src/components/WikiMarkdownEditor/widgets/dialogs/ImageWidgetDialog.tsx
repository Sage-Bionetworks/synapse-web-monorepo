import { ReactNode } from 'react'
import { IMAGE_WIDGET_LABEL } from '../registry/media'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { ImageWidgetForm } from './ImageWidgetForm'
import { WikiWidgetDialogShell } from './WikiWidgetDialogShell'

/** Inserts or edits an `image` widget: one of the page's attachments or a Synapse file, or a web image as markdown. */
export default function ImageWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={IMAGE_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <ImageWidgetForm {...props} widgetType="image" />
    </WikiWidgetDialogShell>
  )
}
