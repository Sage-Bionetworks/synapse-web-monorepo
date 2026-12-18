import SearchIcon from '@mui/icons-material/Search'
import { Button, TextField } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ReactNode, useState } from 'react'
import { SYNAPSE_FORM_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { WikiWidgetEntityFinder } from './WikiWidgetEntityFinder'

const SYNAPSE_FORM_WIDGET_TYPE = 'synapseForm'
const TABLE_ENTITY_TYPES = [EntityType.table]
const PROJECT_ENTITY_TYPES = [EntityType.project]

export const INVALID_SELECTION_MESSAGE =
  'Please make a valid selection and try again.'

type SynapseFormWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function SynapseFormWidgetForm(props: SynapseFormWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const [tableId, setTableId] = useState(initialParams?.tableId ?? '')
  const [showFinder, setShowFinder] = useState(false)

  function save(): string | undefined {
    if (tableId.trim().length === 0) {
      return INVALID_SELECTION_MESSAGE
    }
    // SynapseWebClient replaced every param of an edited form.
    onApply(
      toWidgetMarkup({
        widgetType: SYNAPSE_FORM_WIDGET_TYPE,
        params: { tableId },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        title="Find Table"
        helpMarkdown="Search or Browse Synapse to find a Table and create a form in this Wiki"
        promptCopy="Find Table to create a form"
        selectMultiple={false}
        selectableTypes={TABLE_ENTITY_TYPES}
        visibleTypesInTree={PROJECT_ENTITY_TYPES}
        onConfirm={selected => {
          setTableId(selected[0].targetId)
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
      <Button
        variant="outlined"
        startIcon={<SearchIcon />}
        onClick={() => setShowFinder(true)}
      >
        Find Table
      </Button>
      <TextField
        label="Table ID"
        value={tableId}
        onChange={e => setTableId(e.target.value)}
        fullWidth
        autoFocus
        margin="normal"
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `synapseForm` widget, a form that adds rows to a table. */
export default function SynapseFormWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, wikiPage, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={SYNAPSE_FORM_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <SynapseFormWidgetForm
        initialParams={initialParams}
        wikiPage={wikiPage}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
