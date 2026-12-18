import { getIFrameWidgetFrame } from '@/components/Markdown/widget/MarkdownIFrame'
import { Checkbox, FormControlLabel, TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { IFRAME_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  isValidWikiWidgetUrl,
  javaNumberFormatError,
  parseJavaBoolean,
} from './wikiWidgetValidators'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'

const IFRAME_WIDGET_TYPE = 'iframe'
const DEFAULT_HEIGHT_PX = 400

export const INVALID_URL_MESSAGE = 'Please enter a valid URL'

export function getInvalidSiteMessage(site: string): string {
  return `${site} is not a valid Site URL. Please contact us at synapseInfo@sagebase.org if you would like your Server added to the list of URLs that are allowed.`
}

function getInitialHeight(height: string | undefined): string {
  if (
    height !== undefined &&
    javaNumberFormatError(height, 'int') === undefined
  ) {
    return String(Number(height))
  }
  return String(DEFAULT_HEIGHT_PX)
}

type IFrameWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'onApply' | 'onCancel'
>

function IFrameWidgetForm(props: IFrameWidgetFormProps): ReactNode {
  const { initialParams, onApply, onCancel } = props
  // SynapseWebClient filled the fields only when editing a widget that names a site.
  const initialSite = initialParams?.site
  const [site, setSite] = useState(initialSite ?? '')
  const [height, setHeight] = useState(
    initialSite === undefined ? '' : getInitialHeight(initialParams?.height),
  )
  const [includePrincipalId, setIncludePrincipalId] = useState(
    initialSite !== undefined &&
      parseJavaBoolean(initialParams?.includePrincipalId),
  )

  function save(): string | undefined {
    if (!isValidWikiWidgetUrl(site)) {
      return INVALID_URL_MESSAGE
    }
    // The renderer's allowlist, so the editor accepts exactly the sites the page will show.
    if (getIFrameWidgetFrame({ site }) === null) {
      return getInvalidSiteMessage(site)
    }
    // A height that isn't an integer is left out (an edited widget keeps its old one), as SynapseWebClient did.
    const isHeightValid = javaNumberFormatError(height, 'int') === undefined
    onApply(
      toWidgetMarkup({
        widgetType: IFRAME_WIDGET_TYPE,
        params: {
          ...initialParams,
          site,
          includePrincipalId: String(includePrincipalId),
          ...(isHeightValid ? { height: String(Number(height)) } : {}),
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <TextField
        label="Site URL"
        value={site}
        onChange={e => setSite(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
      <TextField
        label="Display height (px)"
        placeholder={`${DEFAULT_HEIGHT_PX} (Default)`}
        value={height}
        onChange={e => setHeight(e.target.value)}
        fullWidth
        margin="normal"
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={includePrincipalId}
            onChange={e => setIncludePrincipalId(e.target.checked)}
          />
        }
        label="Pass the user's ID as a query parameter to the site?  (ie. https://sagebioapp.synapse.org/?principalId=12345)"
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits an `iframe` widget, which shows a page from an allowed site. */
export default function IFrameWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={IFRAME_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <IFrameWidgetForm
        initialParams={initialParams}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
