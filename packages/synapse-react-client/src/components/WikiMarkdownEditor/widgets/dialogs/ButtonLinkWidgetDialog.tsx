import {
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material'
import { ReactNode, useId, useState } from 'react'
import { BUTTON_LINK_WIDGET_LABEL } from '../registry/links'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  DEFAULT_WIKI_WIDGET_ALIGNMENT,
  WikiWidgetAlignmentField,
} from './WikiWidgetAlignmentField'
import {
  isValidWikiWidgetName,
  isValidWikiWidgetUrl,
  parseJavaBoolean,
} from './wikiWidgetValidators'

const BUTTON_LINK_WIDGET_TYPE = 'buttonlink'

type ButtonStyle = 'light' | 'dark'

type ButtonLinkWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'onApply' | 'onCancel'
>

function ButtonLinkWidgetForm(props: ButtonLinkWidgetFormProps): ReactNode {
  const { initialParams, onApply, onCancel } = props
  const [url, setUrl] = useState(initialParams?.url ?? '')
  const [buttonText, setButtonText] = useState(initialParams?.text ?? '')
  const [buttonStyle, setButtonStyle] = useState<ButtonStyle>(
    parseJavaBoolean(initialParams?.highlight) ? 'dark' : 'light',
  )
  // An alignment the buttons don't offer is kept as it was written.
  const [alignment, setAlignment] = useState(
    initialParams?.align ?? DEFAULT_WIKI_WIDGET_ALIGNMENT,
  )
  const styleLabelId = useId()
  const previewLabelId = useId()

  function save(): string | undefined {
    if (!isValidWikiWidgetUrl(url)) {
      return `Invalid URL: ${url}`
    }
    if (!isValidWikiWidgetName(buttonText)) {
      return `Invalid name: ${buttonText}`
    }
    // The widget is rewritten from the fields alone; other params of an edited button are dropped.
    onApply(
      toWidgetMarkup({
        widgetType: BUTTON_LINK_WIDGET_TYPE,
        params: {
          text: buttonText,
          url,
          ...(buttonStyle === 'dark' && { highlight: 'true' }),
          align: alignment,
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="URL"
        value={url}
        onChange={e => setUrl(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
      <TextField
        label="Button Text"
        value={buttonText}
        onChange={e => setButtonText(e.target.value)}
        fullWidth
        margin="normal"
      />
      <FormControl margin="normal" fullWidth>
        <FormLabel id={styleLabelId}>Button Style</FormLabel>
        <RadioGroup
          row
          aria-labelledby={styleLabelId}
          value={buttonStyle}
          onChange={e => setButtonStyle(e.target.value as ButtonStyle)}
        >
          <FormControlLabel value="light" control={<Radio />} label="Light" />
          <FormControlLabel value="dark" control={<Radio />} label="Dark" />
        </RadioGroup>
      </FormControl>
      <WikiWidgetAlignmentField
        value={alignment}
        onChange={setAlignment}
        margin="normal"
      />
      <Stack
        component="section"
        aria-labelledby={previewLabelId}
        sx={{ mt: 2, gap: 1 }}
      >
        <FormLabel id={previewLabelId}>Preview</FormLabel>
        <div>
          <Button
            variant={buttonStyle === 'dark' ? 'contained' : 'outlined'}
            tabIndex={-1}
            disableRipple
          >
            {buttonText}
          </Button>
        </div>
      </Stack>
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `buttonlink` widget: a button that opens a URL. */
export default function ButtonLinkWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={BUTTON_LINK_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <ButtonLinkWidgetForm
        initialParams={initialParams}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
