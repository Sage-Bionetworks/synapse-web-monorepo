import { useState } from 'react'

/** The selection of an editable list's rows, and the edits that act on it. */
export type SelectableRows<Row> = {
  isSelected: (row: Row) => boolean
  setSelected: (row: Row, selected: boolean) => void
  selectedCount: number
  /** True when the list has rows and all of them are selected */
  allSelected: boolean
  setAllSelected: (selected: boolean) => void
  /** The selected row, when exactly one is selected */
  singleSelectedRow: Row | undefined
  /** True when exactly one row is selected and it isn't the first */
  canMoveUp: boolean
  /** True when exactly one row is selected and it isn't the last */
  canMoveDown: boolean
  /** Moves the single selected row one place up (-1) or down (1) */
  moveSelected: (offset: -1 | 1) => void
  /** Removes the selected rows and clears the selection */
  deleteSelected: () => void
}

/**
 * Tracks which of `rows` are selected, by the key `getKey` gives each row, and reorders or deletes
 * them through `onChange`. Keys of rows no longer in `rows` are ignored.
 */
export function useSelectableRows<Row, Key>(
  rows: readonly Row[],
  onChange: (rows: Row[]) => void,
  getKey: (row: Row) => Key,
): SelectableRows<Row> {
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<Key>>(
    () => new Set(),
  )
  const isSelected = (row: Row) => selectedKeys.has(getKey(row))
  const selectedIndexes = rows.flatMap((row, index) =>
    isSelected(row) ? [index] : [],
  )
  const selectedCount = selectedIndexes.length
  const singleSelectedIndex =
    selectedCount === 1 ? selectedIndexes[0] : undefined

  return {
    isSelected,
    setSelected: (row, selected) =>
      setSelectedKeys(current => {
        const next = new Set(current)
        if (selected) {
          next.add(getKey(row))
        } else {
          next.delete(getKey(row))
        }
        return next
      }),
    selectedCount,
    allSelected: rows.length > 0 && selectedCount === rows.length,
    setAllSelected: selected =>
      setSelectedKeys(new Set(selected ? rows.map(getKey) : [])),
    singleSelectedRow:
      singleSelectedIndex === undefined ? undefined : rows[singleSelectedIndex],
    canMoveUp: singleSelectedIndex !== undefined && singleSelectedIndex > 0,
    canMoveDown:
      singleSelectedIndex !== undefined &&
      singleSelectedIndex < rows.length - 1,
    moveSelected: offset => {
      if (singleSelectedIndex === undefined) return
      const reordered = [...rows]
      const [moved] = reordered.splice(singleSelectedIndex, 1)
      reordered.splice(singleSelectedIndex + offset, 0, moved)
      onChange(reordered)
    },
    deleteSelected: () => {
      onChange(rows.filter(row => !isSelected(row)))
      setSelectedKeys(new Set())
    },
  }
}
