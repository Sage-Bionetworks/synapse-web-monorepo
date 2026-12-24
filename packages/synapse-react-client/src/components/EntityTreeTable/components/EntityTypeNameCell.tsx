import {
  convertToEntityType,
  entityTypeToFriendlyName,
} from '@/utils/functions/EntityTypeUtils'
import { Typography } from '@mui/material'
import { CellContext } from '@tanstack/react-table'
import { EntityBundleRow } from '../EntityTreeTable'

/** The name of the entity's type, such as "Materialized View" */
export function EntityTypeNameCell({
  row,
}: CellContext<EntityBundleRow, unknown>) {
  return (
    <Typography variant="body1">
      {entityTypeToFriendlyName(
        convertToEntityType(row.original.entityHeader.type),
      )}
    </Typography>
  )
}
