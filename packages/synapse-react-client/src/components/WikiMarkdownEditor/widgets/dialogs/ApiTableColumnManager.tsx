import Add from '@mui/icons-material/Add'
import {
  Box,
  Button,
  Checkbox,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { ReactNode } from 'react'
import {
  API_TABLE_COLUMN_RENDERERS,
  API_TABLE_COLUMN_SORTS,
  ApiTableColumn,
  createApiTableColumn,
} from './apiTableColumnConfigs'
import { SelectableRowsToolbar } from './SelectableRowsToolbar'
import { useSelectableRows } from './useSelectableRows'

const COLUMN_TOOLBAR_LABELS = {
  selectAll: 'Select all columns',
  deleteSelected: 'Delete selected columns',
}

export type ApiTableColumnManagerProps = {
  columns: ApiTableColumn[]
  onChange: (columns: ApiTableColumn[]) => void
}

function optionsIncluding(options: readonly string[], value: string) {
  // A value written by hand keeps its option, so saving does not change it.
  return options.includes(value) ? options : [...options, value]
}

/** Edits the columns of an API table: their input names, display names, renderers and sort. */
export default function ApiTableColumnManager(
  props: ApiTableColumnManagerProps,
): ReactNode {
  const { columns, onChange } = props
  const selection = useSelectableRows(columns, onChange, column => column.id)

  function updateColumn(id: number, change: Partial<ApiTableColumn>) {
    onChange(
      columns.map(column =>
        column.id === id ? { ...column, ...change } : column,
      ),
    )
  }

  const hasColumns = columns.length > 0
  return (
    <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
      <Typography variant="headline3" component="h3">
        Columns
      </Typography>
      {hasColumns ? (
        <>
          <SelectableRowsToolbar
            selection={selection}
            labels={COLUMN_TOOLBAR_LABELS}
          />
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" />
                <TableCell>Column Name</TableCell>
                <TableCell>Display Name</TableCell>
                <TableCell>Renderer</TableCell>
                <TableCell>Sort</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {columns.map(column => (
                <TableRow key={column.id}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={selection.isSelected(column)}
                      onChange={e =>
                        selection.setSelected(column, e.target.checked)
                      }
                      slotProps={{ input: { 'aria-label': 'Select column' } }}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      fullWidth
                      value={column.columnNames}
                      onChange={e =>
                        updateColumn(column.id, { columnNames: e.target.value })
                      }
                      slotProps={{ htmlInput: { 'aria-label': 'Column Name' } }}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      fullWidth
                      value={column.displayName}
                      onChange={e =>
                        updateColumn(column.id, { displayName: e.target.value })
                      }
                      slotProps={{
                        htmlInput: { 'aria-label': 'Display Name' },
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      fullWidth
                      value={column.renderer}
                      onChange={e =>
                        updateColumn(column.id, { renderer: e.target.value })
                      }
                      inputProps={{ 'aria-label': 'Renderer' }}
                    >
                      {optionsIncluding(
                        API_TABLE_COLUMN_RENDERERS,
                        column.renderer,
                      ).map(renderer => (
                        <MenuItem key={renderer} value={renderer}>
                          {renderer}
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      fullWidth
                      value={column.sort}
                      onChange={e =>
                        updateColumn(column.id, { sort: e.target.value })
                      }
                      inputProps={{ 'aria-label': 'Sort' }}
                    >
                      {API_TABLE_COLUMN_SORTS.map(sort => (
                        <MenuItem key={sort} value={sort}>
                          {sort}
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      ) : (
        <Box sx={{ my: 1 }}>No Columns.</Box>
      )}
      <Button
        size="small"
        variant="outlined"
        startIcon={<Add />}
        sx={{ mt: 1 }}
        onClick={() => onChange([...columns, createApiTableColumn()])}
      >
        Add Column
      </Button>
    </Paper>
  )
}
