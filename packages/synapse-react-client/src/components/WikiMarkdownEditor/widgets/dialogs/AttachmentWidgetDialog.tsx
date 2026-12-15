import { ReactNode, useState } from 'react'
import { ATTACHMENT_WIDGET_LABEL } from '../registry/media'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  UNABLE_TO_INSERT_ATTACHMENT_MESSAGE,
  useChosenAttachmentFileName,
  WikiAttachmentChoice,
  WikiAttachmentChooser,
} from './WikiAttachmentChooser'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'

const ATTACHMENT_WIDGET_TYPE = 'previewattachment'

type AttachmentWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function AttachmentWidgetForm(props: AttachmentWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  // SynapseWebClient did not pre-select the edited widget's file; the list picks its first attachment.
  const [choice, setChoice] = useState<WikiAttachmentChoice>({
    removedIds: [],
  })

  const fileName = useChosenAttachmentFileName(wikiPage, choice)

  function save(): string | undefined {
    if (fileName === undefined) {
      return UNABLE_TO_INSERT_ATTACHMENT_MESSAGE
    }
    // Other params of an edited widget are kept.
    const params = { ...initialParams, fileName }
    const added = choice.uploaded ? [choice.uploaded.id] : []
    // As in SynapseWebClient, removing attachments only counts when no file was uploaded.
    const removed = choice.uploaded ? [] : choice.removedIds
    onApply(toWidgetMarkup({ widgetType: ATTACHMENT_WIDGET_TYPE, params }), {
      added,
      removed,
    })
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <WikiAttachmentChooser
        wikiPage={wikiPage}
        choice={choice}
        onChange={setChoice}
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `previewattachment` widget: a link to, and preview of, one of the page's attachments. */
export default function AttachmentWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={ATTACHMENT_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <AttachmentWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
