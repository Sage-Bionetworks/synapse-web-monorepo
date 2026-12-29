import { EntityLink } from '@/components/EntityLink'
import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ENTITY_LIST_WIDGET_LABEL } from '../registry/entities'
import { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import {
  decodeWidgetValue,
  encodeWidgetValue,
  toWidgetMarkup,
} from '../wikiWidgetMarkup'
import {
  createEntityVersionString,
  EntityVersionReference,
  parseEntityVersionString,
} from './entityVersionString'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  ALL_ENTITY_TYPES,
  WikiWidgetEntityFinder,
} from './WikiWidgetEntityFinder'
import { SelectableRowsToolbar } from './SelectableRowsToolbar'
import { useSelectableRows } from './useSelectableRows'
import Add from '@mui/icons-material/Add'
import Edit from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  Checkbox,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  TextField,
} from '@mui/material'
import { ReactNode, useRef, useState } from 'react'

export const ENTITY_LIST_WIDGET_TYPE = 'entitylist'

const RECORD_DELIMITER = ';'
const NOTE_DELIMITER = ','

/** An entry of an entity list: an entity, at a version or the latest, and an optional note. */
export type EntityListRecord = {
  reference: EntityVersionReference
  note?: string
}

/**
 * Reads an entity list widget's `list` param: records separated by `;`, each an entity version string
 * optionally followed by `,` and the note, encoded once more than the param itself.
 */
export function parseEntityListRecords(list: string): EntityListRecord[] {
  if (list === '') {
    return []
  }
  return list.split(RECORD_DELIMITER).flatMap(entry => {
    const [entity, note] = entry.split(NOTE_DELIMITER)
    const reference = entity ? parseEntityVersionString(entity) : null
    if (!reference) {
      return []
    }
    return [
      {
        reference,
        note: note === undefined ? undefined : decodeWidgetValue(note),
      },
    ]
  })
}

/** Writes records as an entity list widget's `list` param; see {@link parseEntityListRecords}. */
export function entityListRecordsToString(records: EntityListRecord[]): string {
  return records
    .map(({ reference, note }) => {
      const entity = createEntityVersionString(reference)
      return note
        ? `${entity}${NOTE_DELIMITER}${encodeWidgetValue(note)}`
        : entity
    })
    .join(RECORD_DELIMITER)
}

type EntityListRow = EntityListRecord & { key: number }

type EntityListWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function EntityListWidgetForm(props: EntityListWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const nextKey = useRef(0)
  const toRow = (record: EntityListRecord): EntityListRow => ({
    ...record,
    key: nextKey.current++,
  })
  const [rows, setRows] = useState<EntityListRow[]>(() =>
    parseEntityListRecords(initialParams?.list ?? '').map(toRow),
  )
  const selection = useSelectableRows(rows, setRows, row => row.key)
  const [showFinder, setShowFinder] = useState(false)
  const [noteEdit, setNoteEdit] = useState<{ key: number; note: string }>()

  const { singleSelectedRow } = selection

  function onSave(): string | undefined {
    // SynapseWebClient always wrote `desc=false`; other params are kept as they were.
    const params: Record<string, string> = { ...initialParams, desc: 'false' }
    params.list = entityListRecordsToString(rows)
    onApply(toWidgetMarkup({ widgetType: ENTITY_LIST_WIDGET_TYPE, params }))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      {rows.length > 0 && (
        <>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <SelectableRowsToolbar selection={selection} />
            <Button
              size="small"
              startIcon={<Edit />}
              disabled={!singleSelectedRow}
              onClick={() =>
                singleSelectedRow &&
                setNoteEdit({
                  key: singleSelectedRow.key,
                  note: singleSelectedRow.note ?? '',
                })
              }
            >
              Edit Note
            </Button>
          </Stack>
          <Table size="small" aria-label="Entities">
            <TableBody>
              {rows.map(row => {
                const entityVersion = createEntityVersionString(row.reference)
                return (
                  <TableRow key={row.key}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        slotProps={{
                          input: { 'aria-label': `Select ${entityVersion}` },
                        }}
                        checked={selection.isSelected(row)}
                        onChange={e =>
                          selection.setSelected(row, e.target.checked)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <EntityLink
                        entity={row.reference.targetId}
                        versionNumber={row.reference.targetVersionNumber}
                      />
                    </TableCell>
                    <TableCell>
                      {row.reference.targetVersionNumber != null &&
                        `Version ${row.reference.targetVersionNumber}`}
                    </TableCell>
                    <TableCell>{row.note}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </>
      )}
      <Box sx={{ mt: 1 }}>
        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={() => setShowFinder(true)}
        >
          Add Entities
        </Button>
      </Box>
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        title="Insert Item List"
        helpMarkdown="Search or Browse Synapse to find items and insert them as a list into this Wiki page"
        promptCopy="Find items in Synapse to insert them as a list into this Wiki"
        selectMultiple
        selectableTypes={ALL_ENTITY_TYPES}
        onConfirm={selected => {
          setRows(current => [
            ...current,
            ...selected.map(({ targetId, targetVersionNumber }) =>
              toRow({ reference: { targetId, targetVersionNumber } }),
            ),
          ])
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
      <ConfirmationDialog
        open={noteEdit !== undefined}
        title="Note"
        content={
          <TextField
            label="Enter note"
            value={noteEdit?.note ?? ''}
            onChange={e =>
              setNoteEdit(
                current => current && { ...current, note: e.target.value },
              )
            }
            autoFocus
            fullWidth
            sx={{ mt: 1 }}
          />
        }
        onConfirm={() => {
          if (noteEdit) {
            setRows(current =>
              current.map(row =>
                row.key === noteEdit.key
                  ? { ...row, note: noteEdit.note }
                  : row,
              ),
            )
          }
          setNoteEdit(undefined)
        }}
        onCancel={() => setNoteEdit(undefined)}
      />
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits an `entitylist` widget: a list of entities, each with an optional note. */
export default function EntityListWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={ENTITY_LIST_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <EntityListWidgetForm {...props} />
    </WikiWidgetDialogShell>
  )
}
