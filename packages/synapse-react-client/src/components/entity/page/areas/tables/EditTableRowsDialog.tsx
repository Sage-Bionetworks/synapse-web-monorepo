import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBaseTitle } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { getViewScopeForEntity } from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorUtils'
import { useGetDefaultColumnModels } from '@/synapse-queries/table/useColumnModel'
import { useTableUpdateTransaction } from '@/synapse-queries/table/useTableUpdateTransaction'
import { formatDate } from '@/utils/functions/DateFormatter'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import Add from '@mui/icons-material/Add'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  LinearProgress,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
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
  getNewRowValues,
  getQueryResultColumns,
  RowEditColumn,
  validateCellValue,
} from './tableRowEdits'

export const EDIT_ROWS_TITLE = 'Edit Rows'
export const LAST_UPDATED_ON = 'Last updated on '
export const ADD_ROW_TEXT = 'Add Row'
export const ADD_ROW_LABEL = 'Add a row'
export const TOGGLE_SELECTION_LABEL = 'Select or deselect all rows'
export const SELECT_MENU_LABEL = 'Select'
export const SELECT_ALL_TEXT = 'All'
export const SELECT_NONE_TEXT = 'None'
export const DELETE_SELECTED_LABEL = 'Delete the selected rows'
export const SAVE_TEXT = 'Save'
export const CANCEL_TEXT = 'Cancel'
export const APPLYING_CHANGES_TEXT = 'Applying changes...'
export const SEE_THE_ERRORS_ABOVE = 'See the error(s) above.'
export const UNSAVED_CHANGES_TITLE = 'Unsaved Changes'
export const YOU_HAVE_UNSAVED_CHANGES =
  'You have unsaved changes. Do you want to discard your changes?'
export const RESULTS_OF_ANOTHER_TABLE_ERROR =
  'These results are not from this table, so they cannot be edited here.'
export const getSelectRowLabel = (rowNumber: number) =>
  `Select row ${rowNumber}`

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

type RowSelectionToolbarProps = {
  selectedCount: number
  onSelectAll: () => void
  onSelectNone: () => void
  onAddRow: () => void
  onDeleteSelected: () => void
}

/** Selects, adds and deletes a table's rows */
function RowSelectionToolbar({
  selectedCount,
  onSelectAll,
  onSelectNone,
  onAddRow,
  onDeleteSelected,
}: RowSelectionToolbarProps) {
  const [selectMenuAnchor, setSelectMenuAnchor] = useState<HTMLElement>()
  const closeSelectMenu = () => setSelectMenuAnchor(undefined)
  return (
    <Stack direction="row" sx={{ gap: 2 }}>
      <ButtonGroup variant="outlined" size="small">
        <Tooltip title={TOGGLE_SELECTION_LABEL}>
          <Button
            aria-label={TOGGLE_SELECTION_LABEL}
            onClick={selectedCount > 0 ? onSelectNone : onSelectAll}
          >
            <CheckBoxOutlineBlank fontSize="small" />
          </Button>
        </Tooltip>
        <Button
          aria-label={SELECT_MENU_LABEL}
          aria-haspopup="menu"
          onClick={e => setSelectMenuAnchor(e.currentTarget)}
        >
          <ArrowDropDown fontSize="small" />
        </Button>
      </ButtonGroup>
      <Menu
        anchorEl={selectMenuAnchor}
        open={selectMenuAnchor != null}
        onClose={closeSelectMenu}
      >
        <ListSubheader>{SELECT_MENU_LABEL}</ListSubheader>
        <MenuItem
          onClick={() => {
            onSelectAll()
            closeSelectMenu()
          }}
        >
          {SELECT_ALL_TEXT}
        </MenuItem>
        <MenuItem
          onClick={() => {
            onSelectNone()
            closeSelectMenu()
          }}
        >
          {SELECT_NONE_TEXT}
        </MenuItem>
      </Menu>
      <ButtonGroup size="small">
        <Tooltip title={ADD_ROW_LABEL}>
          <IconButton aria-label={ADD_ROW_LABEL} onClick={onAddRow}>
            <Add />
          </IconButton>
        </Tooltip>
        <Tooltip title={DELETE_SELECTED_LABEL}>
          <span>
            <IconButton
              aria-label={DELETE_SELECTED_LABEL}
              color={selectedCount > 0 ? 'error' : 'default'}
              disabled={selectedCount === 0}
              onClick={onDeleteSelected}
            >
              <DeleteOutlineOutlined />
            </IconButton>
          </span>
        </Tooltip>
      </ButtonGroup>
    </Stack>
  )
}

type EditableTableRowProps = {
  row: EditorRow
  rowNumber: number
  columns: RowEditColumn[]
  editableColumnNames: ReadonlySet<string>
  /** A table's rows can be selected, to be deleted; a view's can't */
  isSelectable: boolean
  isSelected: boolean
  /** Cell errors show once saving was attempted */
  isSaveAttempted: boolean
  onCellChange: (rowKey: string, index: number, value: string | null) => void
  onToggleSelected: (rowKey: string) => void
}

/**
 * One row of the editor. Memoized, with callbacks that name the row, so that editing a cell renders only its row: a
 * page can hold hundreds of rows of dozens of cell editors each.
 */
const EditableTableRow = memo(function EditableTableRow({
  row,
  rowNumber,
  columns,
  editableColumnNames,
  isSelectable,
  isSelected,
  isSaveAttempted,
  onCellChange,
  onToggleSelected,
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
      {isSelectable && (
        <TableCell padding="checkbox">
          <Checkbox
            checked={isSelected}
            onChange={() => onToggleSelected(row.key)}
            slotProps={{
              input: { 'aria-label': getSelectRowLabel(rowNumber) },
            }}
          />
        </TableCell>
      )}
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
 * Edits the cells of a page of a table's or entity view's query results, and adds and deletes a table's rows. A
 * view's default columns, which Synapse keeps from the entities it shows, are not edited. Mount it to show it.
 */
export default function EditTableRowsDialog({
  entity,
  queryResultBundle,
  onClose,
  onSaved,
}: EditTableRowsDialogProps) {
  const entityType = convertToEntityType(entity.concreteType)
  const isTable = entityType === EntityType.table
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
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(
    new Set(),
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

  const toggleRowSelected = useCallback((rowKey: string) => {
    setSelectedKeys(current => {
      const next = new Set(current)
      if (!next.delete(rowKey)) {
        next.add(rowKey)
      }
      return next
    })
  }, [])

  function addRow() {
    setRows(current => [
      ...current,
      { key: uniqueId('row-'), values: getNewRowValues(columns) },
    ])
  }

  function deleteSelectedRows() {
    setRows(current => current.filter(row => !selectedKeys.has(row.key)))
    setSelectedKeys(new Set())
  }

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
        {isTable && (
          <RowSelectionToolbar
            selectedCount={selectedKeys.size}
            onSelectAll={() =>
              setSelectedKeys(new Set(rows.map(row => row.key)))
            }
            onSelectNone={() => setSelectedKeys(new Set())}
            onAddRow={addRow}
            onDeleteSelected={deleteSelectedRows}
          />
        )}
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
                {isTable && <TableCell padding="checkbox" />}
                {columns.map(column => (
                  <TableCell key={getColumnKey(column)}>
                    {column.name}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row, rowIndex) => (
                <EditableTableRow
                  key={row.key}
                  row={row}
                  rowNumber={rowIndex + 1}
                  columns={columns}
                  editableColumnNames={editableColumnNames}
                  isSelectable={isTable}
                  isSelected={selectedKeys.has(row.key)}
                  isSaveAttempted={isSaveAttempted}
                  onCellChange={setCellValue}
                  onToggleSelected={toggleRowSelected}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {isTable && (
          <Box>
            <Button variant="contained" startIcon={<Add />} onClick={addRow}>
              {ADD_ROW_TEXT}
            </Button>
          </Box>
        )}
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
