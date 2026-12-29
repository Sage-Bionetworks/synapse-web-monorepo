import { TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { LINK_WIDGET_LABEL } from '../registry/links'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  isSynapseIdText,
  isValidWikiWidgetName,
  isValidWikiWidgetUrl,
} from './wikiWidgetValidators'

type LinkWidgetFormProps = Pick<WikiWidgetDialogProps, 'onApply' | 'onCancel'>

function LinkWidgetForm({ onApply, onCancel }: LinkWidgetFormProps): ReactNode {
  const [url, setUrl] = useState('')
  const [linkText, setLinkText] = useState('')

  function save(): string | undefined {
    if (!(isValidWikiWidgetUrl(url) || isSynapseIdText(url))) {
      return `Invalid URL or Synapse ID: ${url}`
    }
    if (!isValidWikiWidgetName(linkText)) {
      return `Invalid name: ${linkText}`
    }
    onApply(`[${linkText}](${url})`)
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="URL or Synapse ID"
        value={url}
        onChange={e => setUrl(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
      <TextField
        label="Link Text"
        value={linkText}
        onChange={e => setLinkText(e.target.value)}
        fullWidth
        margin="normal"
      />
    </WikiWidgetDialogForm>
  )
}

/** Writes a markdown link, `[text](url)`, to a URL or a Synapse ID. It does not edit existing links. */
export default function LinkWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={LINK_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <LinkWidgetForm onApply={onApply} onCancel={onCancel} />
    </WikiWidgetDialogShell>
  )
}
