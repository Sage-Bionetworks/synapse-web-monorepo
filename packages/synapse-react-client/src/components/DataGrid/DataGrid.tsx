import { modelColsToGrid } from '@/components/DataGrid/utils/modelColsToGrid'
import { SchemaPropertiesMap } from '@/utils/jsonschema/getSchemaPropertyInfo'
import classNames from 'classnames'
import { JSONSchema7 } from 'json-schema'
import { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import {
  DynamicDataSheetGrid,
  DataSheetGridRef,
} from '@sage-bionetworks/react-datasheet-grid'
import '@sage-bionetworks/react-datasheet-grid/dist/style.css'
import '../../style/components/_data-grid-extra.scss'
import { SelectionWithId } from '@sage-bionetworks/react-datasheet-grid'
import {
  renderRecordSetContextMenu,
  renderViewContextMenu,
} from './components/contextMenu'
import {
  DataSheetGridFooter,
  GridSizeContext,
  ReadOnlyDataSheetGridFooter,
} from './components/GridFooter/DataSheetGridFooter'
import { DataGridRow, Operation } from './DataGridTypes'
import { GRID_ROW_REACT_KEY_PROPERTY } from './utils/DataGridUtils'
import { getCellClassName } from './utils/getCellClassName'
import { getNamedColumnIndices } from './utils/getNamedColumnIndices'
import { GridSize } from './utils/gridCellUsage'
import { useColumnResizeHandles } from './hooks/useColumnResizeHandles'
import { useGridScrollAreaHeight } from './hooks/useGridScrollAreaHeight'
import {
  calculateDefaultColumnWidth,
  HeaderOptions,
} from './utils/calculateColumnWidth'
import type { RemoteSelection } from './hooks/useRemoteSelections'

type DataGridProps = {
  gridRef: React.RefObject<DataSheetGridRef | null>
  columnNames: string[]
  columnOrder: number[]
  schemaPropertiesInfo: SchemaPropertiesMap
  rowValues: DataGridRow[]
  entityIsView: boolean
  jsonSchema: JSONSchema7 | undefined
  lastSelection: SelectionWithId | null
  handleChange: (newValue: DataGridRow[], operations: Operation[]) => void
  handleSelectionChange: (opts: { selection: SelectionWithId | null }) => void
  remoteSelections?: readonly RemoteSelection[]
  upsertKey?: string[]
  /** Called for the undo shortcut while a cell is active and not being edited */
  onUndo?: () => void
  /** Called for the redo shortcut while a cell is active and not being edited */
  onRedo?: () => void
  /**
   * Height in pixels for the whole grid, including the footer below the rows. A grid whose
   * rows need less height is shorter. Omit it for react-datasheet-grid's default height.
   */
  height?: number
}

/**
 * Component that renders a data grid/spreadsheet using react-datasheet-grid.
 * @param props
 * @constructor
 */
export default function DataGrid(props: DataGridProps) {
  const {
    gridRef,
    rowValues,
    columnNames,
    columnOrder,
    schemaPropertiesInfo,
    entityIsView,
    jsonSchema,
    lastSelection,
    handleChange,
    handleSelectionChange,
    remoteSelections,
    upsertKey,
    onUndo,
    onRedo,
    height,
  } = props

  // Move columnWidths state into DataGrid
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})

  // Pin state management for first column
  const [isPinned, setIsPinned] = useState(false)

  // Initialize column widths with defaults when columns first become available
  useEffect(() => {
    if (!columnNames || !columnOrder) {
      return
    }

    // Initialize widths for any columns that don't have them yet
    setColumnWidths(prev => {
      const modelColumnNames = columnOrder.map(idx => columnNames[idx])

      // Check if any columns need initialization
      const needsUpdate = modelColumnNames.some(name => !prev[name])

      if (!needsUpdate) {
        return prev // Return same reference to avoid triggering updates
      }

      const newWidths = { ...prev }
      modelColumnNames.forEach((columnName, arrayIndex) => {
        if (!newWidths[columnName]) {
          // Calculate default width using centralized function
          const propertyInfo = schemaPropertiesInfo[columnName]
          const headerOptions: HeaderOptions = {
            showPinIcon: arrayIndex === 0,
            hasDescription: !!propertyInfo?.description,
          }
          newWidths[columnName] = calculateDefaultColumnWidth(
            columnName,
            propertyInfo,
            headerOptions,
          )
        }
      })
      return newWidths
    })
  }, [columnNames, columnOrder, schemaPropertiesInfo])

  // Handler to toggle pin state for the first column only
  const handleTogglePin = useCallback(
    (columnIndex: number) => {
      // Validate columnIndex
      if (
        typeof columnIndex !== 'number' ||
        columnIndex < 0 ||
        !columnOrder ||
        columnIndex >= columnOrder.length
      ) {
        return
      }

      if (columnIndex !== 0) return // Only allow first column pinning

      setIsPinned(prev => !prev)
    },
    [columnOrder],
  )

  // Memoize the pinned columns set to prevent recalculation during scroll
  const pinnedColumnsSet = useMemo<Set<number>>(() => {
    return isPinned ? new Set([0]) : new Set()
  }, [isPinned])

  const colValues = useMemo(
    () =>
      modelColsToGrid(
        columnNames,
        columnOrder,
        schemaPropertiesInfo,
        columnWidths,
        pinnedColumnsSet,
        handleTogglePin,
        upsertKey,
      ),
    [
      columnNames,
      columnOrder,
      schemaPropertiesInfo,
      columnWidths,
      pinnedColumnsSet,
      handleTogglePin,
      upsertKey,
    ],
  )
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null)

  // Every column in the model counts, including removed ones, which leave `columnOrder` but keep
  // their cells in every row, so they still slow the grid
  const columnCount = useMemo(
    () =>
      getNamedColumnIndices(
        columnNames,
        columnNames.map((_name, index) => index),
      ).length,
    [columnNames],
  )
  const gridSize = useMemo<GridSize>(
    () => ({ rowCount: rowValues.length, columnCount }),
    [rowValues.length, columnCount],
  )

  // Wrap rowClassName in useCallback
  const rowClassNameCallback = useCallback(
    ({ rowData, rowIndex }: { rowData: DataGridRow; rowIndex: number }) =>
      classNames({
        'row-valid': !!jsonSchema && rowData.__validationStatus === 'valid',
        'row-invalid': !!jsonSchema && rowData.__validationStatus === 'invalid',
        'row-unknown': !!jsonSchema && rowData.__validationStatus === 'pending',
        'row-selected': selectedRowIndex === rowIndex,
      }),
    [jsonSchema, selectedRowIndex],
  )

  // Wrap cellClassName in useCallback
  const cellClassNameCallback = useCallback(
    ({
      rowData,
      rowIndex,
      columnId,
    }: {
      rowData: unknown
      rowIndex: number
      columnId?: string
    }) => {
      return getCellClassName({
        rowData: rowData as DataGridRow,
        rowIndex,
        columnId: columnId || '',
        selectedRowIndex,
        lastSelection,
        colValues,
        remoteSelections,
      })
    },
    [selectedRowIndex, lastSelection, colValues, remoteSelections],
  )

  // Wrap duplicateRow in useCallback
  const duplicateRowCallback = useCallback(
    ({ rowData }: { rowData: DataGridRow }) => ({
      ...rowData,
    }),
    [],
  )

  // Wrap onActiveCellChange in useCallback
  const handleActiveCellChange = useCallback(
    ({ cell }: { cell: { row: number; col: number } | null }) => {
      setSelectedRowIndex(cell ? cell.row : null)
    },
    [],
  )

  // Wrapper ref for the grid container
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  // Store the active cell before column resize so we can restore it
  const activeCellBeforeResizeRef = useRef<{ col: number; row: number } | null>(
    null,
  )

  // Handle column resize callback
  const handleColumnResize = useCallback(
    (columnName: string, newWidth: number) => {
      // Save the current active cell before updating widths (which will trigger remount)
      if (gridRef.current) {
        const activeCell = gridRef.current.activeCell
        if (activeCell) {
          activeCellBeforeResizeRef.current = {
            col: activeCell.col,
            row: activeCell.row,
          }
        } else {
          // Explicitly clear the ref if there's no active cell
          activeCellBeforeResizeRef.current = null
        }
      }

      setColumnWidths(prev => ({
        ...prev,
        [columnName]: newWidth,
      }))
    },
    [gridRef],
  )

  // Setup column resize handles
  useColumnResizeHandles({
    wrapperRef,
    colValues,
    onColumnResize: handleColumnResize,
  })

  const scrollAreaHeight = useGridScrollAreaHeight(wrapperRef, height)

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
      <GridSizeContext.Provider value={gridSize}>
        <DynamicDataSheetGrid
          ref={gridRef}
          value={rowValues}
          columns={colValues}
          height={scrollAreaHeight}
          autoAddRow={false}
          disableSmartDelete
          addRowsComponent={
            entityIsView ? ReadOnlyDataSheetGridFooter : DataSheetGridFooter
          }
          contextMenuComponent={
            entityIsView ? renderViewContextMenu : renderRecordSetContextMenu
          }
          rowKey={GRID_ROW_REACT_KEY_PROPERTY}
          rowClassName={rowClassNameCallback}
          cellClassName={cellClassNameCallback}
          duplicateRow={duplicateRowCallback}
          onChange={handleChange}
          onActiveCellChange={handleActiveCellChange}
          onSelectionChange={handleSelectionChange}
          onUndo={onUndo}
          onRedo={onRedo}
        />
      </GridSizeContext.Provider>
    </div>
  )
}
