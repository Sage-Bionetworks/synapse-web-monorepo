import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBaseTitle } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { getViewScopeForEntity } from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorUtils'
import { useGetDefaultColumnModels } from '@/synapse-queries/table/useColumnModel'
import { useTableUpdateTransaction } from '@/synapse-queries/table/useTableUpdateTransaction'
import { formatDate } from '@/utils/functions/DateFormatter'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  EntityType,
  EntityUpdateResult,
  ViewEntityType,
} from '@sage-bionetworks/synapse-client'
import { Entity, QueryResultBundle } from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { uniqueId } from 'lodash-es'
import { memo, useCallback, useMemo, useState } from 'react'
import { isQueryResultOfEntity } from './tableEntityState'
import TableCellEditor from './TableCellEditor'
import TableCellValue from './TableCellValue'
import {
  buildPartialRowSet,
  EditedRow,
  getEditableColumnNames,
  getEntityUpdateFailures,
  getQueryResultColumns,
  RowEditColumn,
  validateCellValue,
} from './tableRowEdits'

export const EDIT_ROWS_TITLE = 'Edit Rows'
export const LAST_UPDATED_ON = 'Last updated on '
export const SAVE_TEXT = 'Save'
export const CANCEL_TEXT = 'Cancel'
export const APPLYING_CHANGES_TEXT = 'Applying changes...'
export const SEE_THE_ERRORS_ABOVE = 'See the error(s) above.'
export const UNSAVED_CHANGES_TITLE = 'Unsaved Changes'
export const YOU_HAVE_UNSAVED_CHANGES =
  'You have unsaved changes. Do you want to discard your changes?'
export const RESULTS_OF_ANOTHER_TABLE_ERROR =
  'These results are not from this table, so they cannot be edited here.'

const CELL_MIN_WIDTH = 180
// A derived column has no id, but is named by its expression
const getColumnKey = (column: RowEditColumn) =>
  `${column.id ?? ''}:${column.name}`

type EditorRow = EditedRow & {
  /** Identifies the row in the editor, including a new row, which has no `rowId` yet */
  key: string
}

/** Why each cell of a row can't be saved; a cell that is not edited never has an error */
function getRowErrors(
  row: EditorRow,
  columns: RowEditColumn[],
  editableColumnNames: ReadonlySet<string>,
): (string | undefined)[] {
  return columns.map((column, index) =>
    editableColumnNames.has(column.name)
      ? validateCellValue(column, row.values[index])
      : undefined,
  )
}

type EditableTableRowProps = {
  row: EditorRow
  columns: RowEditColumn[]
  editableColumnNames: ReadonlySet<string>
  /** Cell errors show once saving was attempted */
  isSaveAttempted: boolean
  onCellChange: (rowKey: string, index: number, value: string | null) => void
}

/**
 * One row of the editor. Memoized, with callbacks that name the row, so that editing a cell renders only its row: a
 * page can hold hundreds of rows of dozens of cell editors each.
 */
const EditableTableRow = memo(function EditableTableRow({
  row,
  columns,
  editableColumnNames,
  isSaveAttempted,
  onCellChange,
}: EditableTableRowProps) {
  const errors = useMemo(
    () =>
      isSaveAttempted
        ? getRowErrors(row, columns, editableColumnNames)
        : undefined,
    [isSaveAttempted, row, columns, editableColumnNames],
  )
  return (
    <TableRow>
      {columns.map((column, index) => (
        <TableCell
          key={getColumnKey(column)}
          sx={{ minWidth: CELL_MIN_WIDTH, verticalAlign: 'top' }}
        >
          {editableColumnNames.has(column.name) ? (
            <TableCellEditor
              column={column}
              value={row.values[index]}
              onChange={value => onCellChange(row.key, index, value)}
              error={errors?.[index]}
            />
          ) : (
            <TableCellValue column={column} value={row.values[index]} />
          )}
        </TableCell>
      ))}
    </TableRow>
  )
})

export type EditTableRowsDialogProps = {
  /** The table or entity view whose rows are edited */
  entity: Entity
  /** The page of query results to edit, which must be the entity's own results; only its rows are edited */
  queryResultBundle: QueryResultBundle
  /** Closes the editor, unsaved changes and all; it is not called while the changes are being saved */
  onClose: () => void
  /**
   * Called once the changes are saved, with the entities of a view the changes could not update. It is called even
   * if the dialog was unmounted while saving.
   */
  onSaved: (failures: EntityUpdateResult[]) => void
}

/**
 * Edits the cells of a page of a table's or entity view's query results. A view's default columns, which Synapse
 * keeps from the entities it shows, are not edited. Mount it to show it.
 */
export default function EditTableRowsDialog({
  entity,
  queryResultBundle,
  onClose,
  onSaved,
}: EditTableRowsDialogProps) {
  const entityType = convertToEntityType(entity.concreteType)
  const isView = entityType === EntityType.entityview
  // The results are saved to the entity, so they must be its own, whatever the query that produced them named
  const isEntityResults = isQueryResultOfEntity(queryResultBundle, entity.id!)
  const viewScope = useMemo(() => getViewScopeForEntity(entity), [entity])
  const {
    data: defaultViewColumns,
    isLoading: isLoadingDefaultViewColumns,
    error: defaultViewColumnsError,
  } = useGetDefaultColumnModels(
    viewScope?.viewEntityType ?? ViewEntityType.entityview,
    viewScope?.viewTypeMask,
    { enabled: isView },
  )

  const originalRows = useMemo(
    () => queryResultBundle.queryResult?.queryResults.rows ?? [],
    [queryResultBundle],
  )
  const columns = useMemo(
    () =>
      getQueryResultColumns(
        queryResultBundle.selectColumns,
        queryResultBundle.columnModels ?? [],
      ),
    [queryResultBundle],
  )
  const editableColumnNames = useMemo(
    () => getEditableColumnNames(entityType, columns, defaultViewColumns ?? []),
    [entityType, columns, defaultViewColumns],
  )

  const [rows, setRows] = useState<EditorRow[]>(() =>
    originalRows.map(row => ({
      key: uniqueId('row-'),
      rowId: row.rowId,
      versionNumber: row.versionNumber,
      etag: row.etag,
      values: [...row.values],
    })),
  )
  const [isSaveAttempted, setIsSaveAttempted] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)

  const {
    mutate: saveChanges,
    isPending: isSaving,
    error: saveError,
    reset: resetSave,
  } = useTableUpdateTransaction({
    // Not passed to `mutate`, whose callbacks don't run once the dialog is unmounted
    onSuccess: response => onSaved(getEntityUpdateFailures(response)),
  })

  // Every cell is validated only once saving was attempted, as a cell's errors show only then
  const hasInvalidCells = useMemo(
    () =>
      isSaveAttempted &&
      rows.some(row =>
        getRowErrors(row, columns, editableColumnNames).some(Boolean),
      ),
    [isSaveAttempted, rows, columns, editableColumnNames],
  )

  // Unchanged rows stay the same objects, so that only the edited row renders again
  const setCellValue = useCallback(
    (rowKey: string, index: number, value: string | null) => {
      setRows(current =>
        current.map(row =>
          row.key === rowKey
            ? {
                ...row,
                values: row.values.map((cell, i) =>
                  i === index ? value : cell,
                ),
              }
            : row,
        ),
      )
    },
    [],
  )

  function save() {
    resetSave()
    const partialRowSet = buildPartialRowSet(
      entity.id!,
      originalRows,
      rows,
      columns,
    )
    if (partialRowSet.rows!.length === 0) {
      onClose()
      return
    }
    setIsSaveAttempted(true)
    if (
      rows.some(row =>
        getRowErrors(row, columns, editableColumnNames).some(Boolean),
      )
    ) {
      return
    }
    saveChanges({
      concreteType:
        'org.sagebionetworks.repo.model.table.TableUpdateTransactionRequest',
      entityId: entity.id!,
      changes: [
        {
          concreteType:
            'org.sagebionetworks.repo.model.table.AppendableRowSetRequest',
          entityId: entity.id!,
          toAppend: partialRowSet,
        },
      ],
    })
  }

  function cancel() {
    // As in the codebase's other save dialogs, saving can't be interrupted, and the changes being saved aren't discarded
    if (isSaving) {
      return
    }
    const { rows: changedRows } = buildPartialRowSet(
      entity.id!,
      originalRows,
      rows,
      columns,
    )
    if (changedRows!.length > 0) {
      setIsConfirmingDiscard(true)
    } else {
      onClose()
    }
  }

  const isLoading = isView && isLoadingDefaultViewColumns
  const canSave =
    isEntityResults && !isLoading && defaultViewColumnsError == null

  function renderEditor() {
    if (!isEntityResults) {
      return <Alert severity="error">{RESULTS_OF_ANOTHER_TABLE_ERROR}</Alert>
    }
    if (isLoading) {
      return <SynapseSpinner />
    }
    if (defaultViewColumnsError) {
      return <ErrorBanner error={defaultViewColumnsError} />
    }
    return (
      <Stack sx={{ gap: 2 }}>
        {queryResultBundle.lastUpdatedOn && (
          <Typography variant="smallText1">
            {LAST_UPDATED_ON}
            {formatDate(dayjs(queryResultBundle.lastUpdatedOn))}
          </Typography>
        )}
        <TableContainer>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {columns.map(column => (
                  <TableCell key={getColumnKey(column)}>
                    {column.name}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map(row => (
                <EditableTableRow
                  key={row.key}
                  row={row}
                  columns={columns}
                  editableColumnNames={editableColumnNames}
                  isSaveAttempted={isSaveAttempted}
                  onCellChange={setCellValue}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {hasInvalidCells && (
          <Alert severity="error">{SEE_THE_ERRORS_ABOVE}</Alert>
        )}
        <ErrorBanner error={saveError} />
      </Stack>
    )
  }

  return (
    <>
      <Dialog
        open
        fullScreen
        onClose={(_event, reason) => {
          // Clicking outside the editor would lose its changes
          if (reason !== 'backdropClick') {
            cancel()
          }
        }}
      >
        <DialogBaseTitle
          title={EDIT_ROWS_TITLE}
          hasCloseButton={!isSaving}
          onCancel={cancel}
        />
        <DialogContent>
          {isSaving ? (
            <Stack sx={{ gap: 2 }}>
              <Typography>{APPLYING_CHANGES_TEXT}</Typography>
              <LinearProgress aria-label={APPLYING_CHANGES_TEXT} />
            </Stack>
          ) : (
            renderEditor()
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={cancel} disabled={isSaving}>
            {CANCEL_TEXT}
          </Button>
          {!isSaving && (
            <Button variant="contained" onClick={save} disabled={!canSave}>
              {SAVE_TEXT}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <ConfirmationDialog
        open={isConfirmingDiscard}
        title={UNSAVED_CHANGES_TITLE}
        content={YOU_HAVE_UNSAVED_CHANGES}
        onConfirm={onClose}
        onCancel={() => setIsConfirmingDiscard(false)}
      />
    </>
  )
}
