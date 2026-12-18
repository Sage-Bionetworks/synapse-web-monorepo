import DefaultValueField from '@/components/TableColumnSchemaEditor/ColumnModelFormFields/DefaultValueField'
import { ColumnModelFormData } from '@/components/TableColumnSchemaEditor/Validators/ColumnModelValidator'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import {
  Box,
  FormControl,
  FormHelperText,
  MenuItem,
  Select,
  TextField,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { ColumnTypeEnum } from '@sage-bionetworks/synapse-types'
import { useId, useMemo } from 'react'
import TableFileHandleCellEditor from './TableFileHandleCellEditor'
import {
  getCellValueKind,
  hasEnumValues,
  parseList,
  RowEditColumn,
} from './tableRowEdits'

export const ENTITY_ID_PLACEHOLDER = "Example: 'syn123'"
export const USER_ID_PLACEHOLDER = 'Enter ID or name...'
export const NOTHING_SELECTED_TEXT = 'nothing selected'

export type TableCellEditorProps = {
  column: RowEditColumn
  /** The cell's value as Synapse stores it: a list is a JSON array, a date its milliseconds since the epoch */
  value: string | null
  onChange: (value: string | null) => void
  /** Why the value can't be saved */
  error?: string
}

type CellEditorProps = TableCellEditorProps & { label: string }

/** An enumerated list holds each value as its column's item type, though the enumerated values are strings */
function toListItem(columnType: RowEditColumn['columnType'], value: string) {
  switch (columnType) {
    case ColumnTypeEnum.INTEGER_LIST:
    case ColumnTypeEnum.DATE_LIST:
      return Number(value)
    case ColumnTypeEnum.BOOLEAN_LIST:
      return value === 'true'
    default:
      return value
  }
}

function EnumCellEditor({
  column,
  value,
  onChange,
  error,
  label,
}: CellEditorProps) {
  const isList = getCellValueKind(column) === 'list'
  const selected = isList ? (parseList(value) ?? []).map(String) : (value ?? '')
  return (
    <FormControl size="small" fullWidth error={Boolean(error)}>
      <Select<string | string[]>
        multiple={isList}
        value={selected}
        displayEmpty
        SelectDisplayProps={{ 'aria-label': label }}
        onChange={e => {
          const newValue = e.target.value
          if (Array.isArray(newValue)) {
            onChange(
              newValue.length
                ? JSON.stringify(
                    newValue.map(v => toListItem(column.columnType, v)),
                  )
                : null,
            )
          } else {
            onChange(newValue || null)
          }
        }}
      >
        {!isList && (
          <MenuItem value="">
            <em>{NOTHING_SELECTED_TEXT}</em>
          </MenuItem>
        )}
        {column.enumValues!.map(enumValue => (
          <MenuItem key={enumValue} value={enumValue}>
            {enumValue}
          </MenuItem>
        ))}
      </Select>
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  )
}

/** Booleans, dates and lists are edited as a column's default value is */
function DefaultValueCellEditor({
  column,
  value,
  onChange,
  error,
  label,
}: CellEditorProps) {
  const isList = getCellValueKind(column) === 'list'
  const columnModel = useMemo<ColumnModelFormData>(
    () => ({
      name: column.name,
      columnType: column.columnType as ColumnTypeEnum,
      isSelected: false,
      isOriginallyDefaultColumn: false,
    }),
    [column.name, column.columnType],
  )
  const fieldValue = useMemo(
    () => (isList ? parseList(value) : value) ?? undefined,
    [isList, value],
  )
  return (
    <FormControl size="small" fullWidth error={Boolean(error)}>
      <DefaultValueField<unknown>
        columnModel={columnModel}
        value={fieldValue}
        onChange={newValue => {
          if (newValue == null) {
            onChange(null)
          } else if (isList) {
            const list = newValue as unknown[]
            onChange(list.length ? JSON.stringify(list) : null)
          } else {
            onChange(newValue as string)
          }
        }}
        textFieldProps={{
          size: 'small',
          fullWidth: true,
          slotProps: { htmlInput: { 'aria-label': label } },
        }}
        pickersTextFieldProps={{ size: 'small', fullWidth: true, label }}
        selectProps={{ SelectDisplayProps: { 'aria-label': label } }}
      />
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  )
}

function UserIdCellEditor({ value, onChange, error, label }: CellEditorProps) {
  const inputId = useId()
  return (
    <FormControl size="small" fullWidth error={Boolean(error)}>
      <Box component="label" htmlFor={inputId} sx={visuallyHidden}>
        {label}
      </Box>
      <UserSearchBox
        inputId={inputId}
        value={value}
        placeholder={USER_ID_PLACEHOLDER}
        onChange={principalId => onChange(principalId)}
      />
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  )
}

function TextCellEditor({
  column,
  value,
  onChange,
  error,
  label,
}: CellEditorProps) {
  const kind = getCellValueKind(column)
  const isNumber = kind === 'integer' || kind === 'double'
  return (
    <TextField
      size="small"
      fullWidth
      multiline={kind === 'largeText'}
      minRows={kind === 'largeText' ? 1 : undefined}
      placeholder={kind === 'entityId' ? ENTITY_ID_PLACEHOLDER : undefined}
      value={value ?? ''}
      onChange={e => onChange(e.target.value === '' ? null : e.target.value)}
      error={Boolean(error)}
      helperText={error}
      slotProps={{
        htmlInput: {
          'aria-label': label,
          inputMode: isNumber ? 'decimal' : undefined,
        },
      }}
    />
  )
}

/** Edits one cell of a table's row with the input its column's type calls for */
export default function TableCellEditor(props: TableCellEditorProps) {
  const cellProps: CellEditorProps = { ...props, label: props.column.name }
  if (hasEnumValues(props.column)) {
    return <EnumCellEditor {...cellProps} />
  }
  switch (getCellValueKind(props.column)) {
    case 'boolean':
    case 'date':
    case 'list':
      return <DefaultValueCellEditor {...cellProps} />
    case 'userId':
      return <UserIdCellEditor {...cellProps} />
    case 'fileHandleId':
      return <TableFileHandleCellEditor {...cellProps} />
    case 'string':
    case 'largeText':
    case 'integer':
    case 'double':
    case 'entityId':
      return <TextCellEditor {...cellProps} />
  }
}
