import { CellContext } from '@tanstack/react-table'
import { UserBadgeCell } from '../../EntityFinder/details/view/table/UserBadgeCell'
import { EntityBundleRow } from '../EntityTreeTable'

/** The user who created the entity */
export function CreatedByCell({ row }: CellContext<EntityBundleRow, unknown>) {
  return <UserBadgeCell cellData={row.original.entityHeader.createdBy} />
}
