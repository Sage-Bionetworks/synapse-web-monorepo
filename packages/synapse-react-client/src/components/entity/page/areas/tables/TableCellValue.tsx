import { EntityLink } from '@/components/EntityLink'
import UserOrTeamBadge from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { formatDate } from '@/utils/functions/DateFormatter'
import { Typography } from '@mui/material'
import dayjs from 'dayjs'
import { getCellValueKind, RowEditColumn } from './tableRowEdits'

export type TableCellValueProps = {
  column: RowEditColumn
  value: string | null
}

/** Shows a cell that can't be edited, such as a view's default column, which Synapse keeps from the entity it shows */
export default function TableCellValue({ column, value }: TableCellValueProps) {
  if (value == null) {
    return null
  }
  switch (getCellValueKind(column)) {
    case 'entityId':
      return (
        <EntityLink
          entity={value}
          // SWC-5806: the id column shows the Synapse ID rather than the entity's name
          displayTextField={column.name === 'id' ? 'id' : 'name'}
        />
      )
    case 'userId':
      return <UserOrTeamBadge principalId={value} />
    case 'date':
      return (
        <Typography variant="body2">
          {formatDate(dayjs(Number(value)))}
        </Typography>
      )
    default:
      return (
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {value}
        </Typography>
      )
  }
}
