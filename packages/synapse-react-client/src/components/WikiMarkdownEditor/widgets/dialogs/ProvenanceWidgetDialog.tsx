import { PROVENANCE_WIDGET_LABEL } from '../registry/entities'
import { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import { createEntityVersionString } from './entityVersionString'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  ALL_ENTITY_TYPES_BUT_LINK,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import {
  isDefined,
  javaNumberFormatError,
  parseJavaBoolean,
} from './wikiWidgetValidators'
import SearchIcon from '@mui/icons-material/Search'
import {
  Button,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  Stack,
  TextField,
} from '@mui/material'
import { ReactNode, useState } from 'react'

export const PROVENANCE_WIDGET_TYPE = 'provenance'
export const PROVENANCE_ENTITY_LIST_REQUIRED =
  'Please enter at least one entity'
export const PROVENANCE_DEPTH_REQUIRED = 'Please enter a valid depth'
const DEFAULT_DEPTH = '1'

type ProvenanceWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function ProvenanceWidgetForm(props: ProvenanceWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const [entityList, setEntityList] = useState(initialParams?.entityList ?? '')
  const [depth, setDepth] = useState(initialParams?.depth ?? DEFAULT_DEPTH)
  const [displayHeight, setDisplayHeight] = useState(
    initialParams?.displayHeightPx ?? '',
  )
  const [showExpand, setShowExpand] = useState(
    parseJavaBoolean(initialParams?.showExpand),
  )
  const [showFinder, setShowFinder] = useState(false)

  function onSave(): string | undefined {
    if (!isDefined(entityList)) {
      return PROVENANCE_ENTITY_LIST_REQUIRED
    }
    if (!isDefined(depth)) {
      return PROVENANCE_DEPTH_REQUIRED
    }
    const depthError = javaNumberFormatError(depth, 'int')
    if (depthError) {
      return depthError
    }
    const hasDisplayHeight = isDefined(displayHeight)
    if (hasDisplayHeight) {
      const displayHeightError = javaNumberFormatError(displayHeight, 'int')
      if (displayHeightError) {
        return displayHeightError
      }
    }
    // Other params, such as the legacy `entityId`, are kept as they were.
    const params: Record<string, string> = { ...initialParams }
    params.entityList = entityList
    params.depth = depth
    params.showExpand = String(showExpand)
    if (hasDisplayHeight) {
      params.displayHeightPx = displayHeight
    } else {
      delete params.displayHeightPx
    }
    onApply(toWidgetMarkup({ widgetType: PROVENANCE_WIDGET_TYPE, params }))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 2, pt: 1 }}>
        <TextField
          label="Entity List"
          value={entityList}
          onChange={e => setEntityList(e.target.value)}
          autoFocus
          fullWidth
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <Button
                    startIcon={<SearchIcon />}
                    onClick={() => setShowFinder(true)}
                  >
                    Find Entities
                  </Button>
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField
          label="Depth"
          value={depth}
          onChange={e => setDepth(e.target.value)}
          fullWidth
        />
        <TextField
          label="Display Height (px)"
          placeholder="275 (Default)"
          value={displayHeight}
          onChange={e => setDisplayHeight(e.target.value)}
          fullWidth
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={showExpand}
              onChange={e => setShowExpand(e.target.checked)}
            />
          }
          label="Show Expand"
        />
      </Stack>
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        helpMarkdown="Search or Browse Synapse to find an item and display the Provenance Graph within the Wiki page"
        promptCopy="Find items to insert a Provenance Graph"
        selectMultiple
        selectableTypes={ALL_ENTITY_TYPES_BUT_LINK}
        onConfirm={selected => {
          const added = selected.map(createEntityVersionString)
          setEntityList(current =>
            [...(current ? [current] : []), ...added].join(','),
          )
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `provenance` widget: the provenance graph of one or more entities. */
export default function ProvenanceWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={PROVENANCE_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <ProvenanceWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
