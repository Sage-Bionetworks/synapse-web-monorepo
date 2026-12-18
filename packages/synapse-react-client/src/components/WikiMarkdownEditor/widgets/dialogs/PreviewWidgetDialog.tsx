import { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import { javaNumberFormatError } from './wikiWidgetValidators'
import SearchIcon from '@mui/icons-material/Search'
import { Box, Button, Stack, TextField } from '@mui/material'
import { ReactNode, useState } from 'react'

export const PREVIEW_WIDGET_TYPE = 'preview'
// SynapseWebClient titled this dialog "Preview", though its menu item reads "File Preview".
export const PREVIEW_WIDGET_TITLE = 'Preview'
export const PREVIEW_ENTITY_ID_REQUIRED =
  'Please make a valid selection and try again.'

type PreviewWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function PreviewWidgetForm(props: PreviewWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const [entityId, setEntityId] = useState(initialParams?.entityId ?? '')
  const [version, setVersion] = useState(initialParams?.version ?? '')
  const [showFinder, setShowFinder] = useState(false)

  function onSave(): string | undefined {
    if (entityId.trim().length === 0) {
      return PREVIEW_ENTITY_ID_REQUIRED
    }
    const hasVersion = version.trim().length > 0
    if (hasVersion) {
      const versionError = javaNumberFormatError(version, 'long')
      if (versionError) {
        return versionError
      }
    }
    const params: Record<string, string> = { ...initialParams }
    params.entityId = entityId
    if (hasVersion) {
      params.version = version
    } else {
      delete params.version
    }
    onApply(toWidgetMarkup({ widgetType: PREVIEW_WIDGET_TYPE, params }))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 2, pt: 1 }}>
        <Box>
          <Button
            variant="outlined"
            startIcon={<SearchIcon />}
            onClick={() => setShowFinder(true)}
          >
            Find Entity
          </Button>
        </Box>
        <TextField
          label="Entity ID"
          value={entityId}
          onChange={e => setEntityId(e.target.value)}
          autoFocus
          fullWidth
        />
        <TextField
          label="Version (Optional)"
          value={version}
          onChange={e => setVersion(e.target.value)}
          fullWidth
        />
      </Stack>
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        title="Insert File Preview"
        helpMarkdown="Search or Browse Synapse to find Files and insert a preview into this Wiki page"
        promptCopy="Find a File to insert a preview into this Wiki"
        confirmButtonCopy="Insert"
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        onConfirm={([selected]) => {
          if (selected) {
            setEntityId(selected.targetId)
            setVersion(selected.targetVersionNumber?.toString() ?? '')
          }
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `preview` widget: the preview of a Synapse file. */
export default function PreviewWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={PREVIEW_WIDGET_TITLE}
      onCancel={onCancel}
    >
      <PreviewWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
