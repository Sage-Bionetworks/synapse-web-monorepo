import { TextField } from '@mui/material'
import { ReactNode, useState } from 'react'
import { CYTOSCAPE_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import { WikiWidgetEntityIdField } from './WikiWidgetEntityIdField'

const CYTOSCAPE_WIDGET_TYPE = 'cytoscapeJs25'

export const MISSING_NETWORK_FILE_MESSAGE =
  'Please select a Synapse file representing the Cytoscape JS (JSON).'

type FileField = 'network' | 'style'

type CytoscapeWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function CytoscapeWidgetForm(props: CytoscapeWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const [synapseId, setSynapseId] = useState(initialParams?.synapseId ?? '')
  const [styleSynapseId, setStyleSynapseId] = useState(
    initialParams?.styleSynapseId ?? '',
  )
  const [height, setHeight] = useState(initialParams?.height ?? '')
  const [finderField, setFinderField] = useState<FileField>()

  function save(): string | undefined {
    if (synapseId === '') {
      return MISSING_NETWORK_FILE_MESSAGE
    }
    // Other params of an edited graph are kept, and a blank field keeps its old value, as in SynapseWebClient.
    onApply(
      toWidgetMarkup({
        widgetType: CYTOSCAPE_WIDGET_TYPE,
        params: {
          ...initialParams,
          synapseId,
          ...(styleSynapseId !== '' ? { styleSynapseId } : {}),
          ...(height !== '' ? { height } : {}),
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <WikiWidgetEntityFinder
        open={finderField !== undefined}
        wikiPage={wikiPage}
        selectMultiple={false}
        selectableTypes={FILE_ENTITY_TYPES}
        versionSelection={VersionSelectionType.DISALLOWED}
        opensInProject={false}
        onConfirm={selected => {
          const setId =
            finderField === 'style' ? setStyleSynapseId : setSynapseId
          setId(selected[0].targetId)
          setFinderField(undefined)
        }}
        onCancel={() => setFinderField(undefined)}
      />
      <WikiWidgetEntityIdField
        label="Cytoscape JS network file"
        value={synapseId}
        findButtonText="Find cyjs file"
        onFind={() => setFinderField('network')}
      />
      <WikiWidgetEntityIdField
        label="Cytoscape JS style file"
        value={styleSynapseId}
        findButtonText="Find json file"
        onFind={() => setFinderField('style')}
      />
      <TextField
        label="Display height (px)"
        placeholder="500 (Default)"
        value={height}
        onChange={e => setHeight(e.target.value)}
        fullWidth
        margin="normal"
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `cytoscapeJs25` widget, a network graph drawn from a Cytoscape JS file. */
export default function CytoscapeWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, wikiPage, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={CYTOSCAPE_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <CytoscapeWidgetForm
        initialParams={initialParams}
        wikiPage={wikiPage}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
