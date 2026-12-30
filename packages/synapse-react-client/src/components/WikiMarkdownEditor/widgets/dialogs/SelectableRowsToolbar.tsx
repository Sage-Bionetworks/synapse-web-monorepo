import ArrowDownward from '@mui/icons-material/ArrowDownward'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
import Delete from '@mui/icons-material/Delete'
import { Checkbox, IconButton, Stack, Tooltip } from '@mui/material'
import { ReactNode } from 'react'
import type { SelectableRows } from './useSelectableRows'

/** The accessible names (and tooltips) of the toolbar's controls */
export type SelectableRowsToolbarLabels = {
  selectAll: string
  deleteSelected: string
  moveUp: string
  moveDown: string
}

const DEFAULT_LABELS: SelectableRowsToolbarLabels = {
  selectAll: 'Select all',
  deleteSelected: 'Delete selected',
  moveUp: 'Move up',
  moveDown: 'Move down',
}

export type SelectableRowsToolbarProps<Row> = {
  selection: SelectableRows<Row>
  labels?: Partial<SelectableRowsToolbarLabels>
}

/** A select-all checkbox, and buttons that delete the selected rows or move the selected row. */
export function SelectableRowsToolbar<Row>(
  props: SelectableRowsToolbarProps<Row>,
): ReactNode {
  const { selection } = props
  const labels = { ...DEFAULT_LABELS, ...props.labels }
  const buttons = [
    {
      label: labels.deleteSelected,
      icon: <Delete />,
      disabled: selection.selectedCount === 0,
      onClick: selection.deleteSelected,
    },
    {
      label: labels.moveUp,
      icon: <ArrowUpward />,
      disabled: !selection.canMoveUp,
      onClick: () => selection.moveSelected(-1),
    },
    {
      label: labels.moveDown,
      icon: <ArrowDownward />,
      disabled: !selection.canMoveDown,
      onClick: () => selection.moveSelected(1),
    },
  ]
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }}>
      <Checkbox
        checked={selection.allSelected}
        indeterminate={selection.selectedCount > 0 && !selection.allSelected}
        onChange={e => selection.setAllSelected(e.target.checked)}
        slotProps={{ input: { 'aria-label': labels.selectAll } }}
      />
      {buttons.map(({ label, icon, disabled, onClick }) => (
        <Tooltip key={label} title={label}>
          {/* A disabled button fires no events, so the tooltip listens on a wrapper. */}
          <span>
            <IconButton
              aria-label={label}
              disabled={disabled}
              onClick={onClick}
            >
              {icon}
            </IconButton>
          </span>
        </Tooltip>
      ))}
    </Stack>
  )
}
