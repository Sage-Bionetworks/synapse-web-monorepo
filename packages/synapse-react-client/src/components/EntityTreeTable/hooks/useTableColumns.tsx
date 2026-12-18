import { useMemo } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { useTheme, useMediaQuery } from '@mui/material'
import { EntityBundleRow } from '../EntityTreeTable'
import { NameCell } from '../components/EntityNameCell'
import { IdCell } from '../components/IdCell'
import { IdColumnHeader } from '../components/IdColumnHeader'
import { ModifiedOnCell } from '../../EntityFinder/details/view/table/ModifiedOnCell'
import { ModifiedByCell } from '../../EntityFinder/details/view/table/ModifiedByCell'
import { CreatedOnCell } from '../../EntityFinder/details/view/table/CreatedOnCell'
import { FileEntitySizeCell } from '../../EntityFinder/details/view/table/FileEntitySizeCell'
import { FileEntityMD5Cell } from '../../EntityFinder/details/view/table/FileEntityMD5Cell'
import { AddFileToDownloadListCell } from '../../EntityFinder/details/view/table/AddToDownloadListCell'
import {
  NameColumnHeader,
  CreatedOnColumnHeader,
  ModifiedOnColumnHeader,
} from '../components/ColumnHeaders'
import { EntityBadgeIconsCell } from '../components/EntityBadgeIconsCell'
import { CheckboxCell } from '../components/CheckboxCell'
import { EntityTypeNameCell } from '../components/EntityTypeNameCell'
import { ItemCountCell } from '../components/ItemCountCell'
import { CreatedByCell } from '../components/CreatedByCell'
import {
  CREATED_BY_COLUMN_TITLE,
  EntityTreeColumnSet,
  ITEM_COUNT_COLUMN_TITLE,
  TYPE_COLUMN_TITLE,
} from '../entityTreeTypes'
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd'

type Column = ColumnDef<EntityBundleRow>

// Fit the longest default-format date, "12/30/2026 12:24 PM", and an ID like "syn77649345" without clipping
const DATE_COLUMN_SIZE = 170
const ID_COLUMN_SIZE = 120
// Name takes the table's spare width, so its minimum stays small enough for every column set to fit at 1440px
const NAME_COLUMN_SIZE = 500

const ID_COLUMN: Column = {
  id: 'id',
  header: IdColumnHeader,
  cell: IdCell,
  enableSorting: false,
  size: ID_COLUMN_SIZE,
}

const MODIFIED_BY_COLUMN: Column = {
  id: 'modifiedBy',
  header: 'Modified By',
  cell: ModifiedByCell,
  enableSorting: false,
  size: 130,
}

function getCreatedOnColumn(enableSorting: boolean): Column {
  return {
    accessorKey: 'entityHeader.createdOn',
    id: 'createdOn',
    header: CreatedOnColumnHeader,
    cell: CreatedOnCell,
    enableSorting,
    size: DATE_COLUMN_SIZE,
  }
}

function getModifiedOnColumn(enableSorting: boolean): Column {
  return {
    accessorKey: 'entityHeader.modifiedOn',
    id: 'modifiedOn',
    header: ModifiedOnColumnHeader,
    cell: ModifiedOnCell,
    enableSorting,
    size: DATE_COLUMN_SIZE,
  }
}

type Breakpoints = { isMediumAndUp: boolean; isXtraLarge: boolean }

function getFileColumns(
  enableSorting: boolean,
  { isMediumAndUp, isXtraLarge }: Breakpoints,
): Column[] {
  const columns: Column[] = []
  if (isMediumAndUp) {
    columns.push(ID_COLUMN)
  }
  if (isXtraLarge) {
    columns.push(getCreatedOnColumn(enableSorting))
  }
  if (isMediumAndUp) {
    columns.push(getModifiedOnColumn(enableSorting))
  }
  if (isXtraLarge) {
    columns.push(MODIFIED_BY_COLUMN)
  }
  if (isMediumAndUp) {
    columns.push({
      id: 'size',
      header: 'Size',
      cell: FileEntitySizeCell,
      enableSorting: false,
      size: 80,
    })
  }
  if (isXtraLarge) {
    columns.push({
      id: 'md5',
      header: 'MD5',
      cell: FileEntityMD5Cell,
      enableSorting: false,
    })
  }
  columns.push({
    id: 'download',
    header: 'Download',
    cell: props => (
      <AddFileToDownloadListCell
        {...props}
        downloadIcon={<PlaylistAddIcon />}
      />
    ),
    enableSorting: false,
    size: 90,
  })
  return columns
}

// The columns and order of the project's Tables and Datasets lists in the classic Synapse web client
function getTableListColumns(
  enableSorting: boolean,
  showItemCount: boolean,
  { isMediumAndUp, isXtraLarge }: Breakpoints,
): Column[] {
  const columns: Column[] = []
  if (isMediumAndUp) {
    columns.push({
      id: 'type',
      header: TYPE_COLUMN_TITLE,
      cell: EntityTypeNameCell,
      enableSorting: false,
      size: 150,
    })
  }
  if (isMediumAndUp && showItemCount) {
    columns.push({
      id: 'itemCount',
      header: ITEM_COUNT_COLUMN_TITLE,
      cell: ItemCountCell,
      enableSorting: false,
      size: 90,
    })
  }
  if (isXtraLarge) {
    columns.push(
      {
        id: 'createdBy',
        header: CREATED_BY_COLUMN_TITLE,
        cell: CreatedByCell,
        enableSorting: false,
        size: 130,
      },
      MODIFIED_BY_COLUMN,
    )
  }
  if (isMediumAndUp) {
    columns.push(
      getModifiedOnColumn(enableSorting),
      getCreatedOnColumn(enableSorting),
      ID_COLUMN,
    )
  }
  return columns
}

export const useTableColumns = (
  enableSorting: boolean,
  showCheckboxColumn = false,
  columnSet: EntityTreeColumnSet = 'files',
) => {
  // Responsive design hooks
  const theme = useTheme()
  const isXtraLarge = useMediaQuery(theme.breakpoints.up('xl'))
  const isMediumAndUp = useMediaQuery(theme.breakpoints.up('md'))

  // Table columns
  const columns = useMemo<Column[]>(() => {
    const baseColumns: Column[] = []

    if (showCheckboxColumn) {
      baseColumns.push({
        id: 'select',
        header: '',
        cell: CheckboxCell,
        enableSorting: false,
        size: 45,
        minSize: 45,
        maxSize: 45,
      })
    }

    baseColumns.push({
      accessorKey: 'entityHeader.name',
      id: 'name',
      header: NameColumnHeader,
      cell: NameCell,
      enableSorting: enableSorting,
      size: NAME_COLUMN_SIZE,
    })
    if (isMediumAndUp) {
      baseColumns.push({
        id: 'badges',
        header: '',
        cell: EntityBadgeIconsCell,
        enableSorting: false,
        enableResizing: false,
        size: 120,
      })
    }

    const breakpoints = { isMediumAndUp, isXtraLarge }
    return [
      ...baseColumns,
      ...(columnSet === 'files'
        ? getFileColumns(enableSorting, breakpoints)
        : getTableListColumns(
            enableSorting,
            columnSet === 'datasets',
            breakpoints,
          )),
    ]
  }, [enableSorting, isXtraLarge, isMediumAndUp, showCheckboxColumn, columnSet])

  return columns
}
