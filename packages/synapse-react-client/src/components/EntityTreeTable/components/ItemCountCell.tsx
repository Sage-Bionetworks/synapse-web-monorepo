import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import { Box, Skeleton, Typography } from '@mui/material'
import {
  ALL_ENTITY_BUNDLE_FIELDS,
  EntityRefCollectionView,
} from '@sage-bionetworks/synapse-types'
import { CellContext } from '@tanstack/react-table'
import { useInView } from 'react-intersection-observer'
import { EntityBundleRow } from '../EntityTreeTable'

/** The number of items in the draft of a dataset or dataset collection */
export function ItemCountCell({ row }: CellContext<EntityBundleRow, unknown>) {
  // The tree renders every loaded row, so only a row on screen fetches its bundle
  const { ref, inView } = useInView()
  // The row's version is the entity's current version, which is the draft. Requesting the same bundle as the row's
  // badges shares their cached request, so the column adds none.
  const { data: bundle, isLoading } = useGetEntityBundle(
    row.original.entityId,
    row.original.versionNumber,
    ALL_ENTITY_BUNDLE_FIELDS,
    { enabled: inView },
  )
  const collection = bundle?.entity as EntityRefCollectionView | undefined
  return (
    <Box ref={ref}>
      {!inView || isLoading ? (
        <Skeleton width={50} />
      ) : (
        collection && (
          <Typography variant="body1">
            {(collection.items?.length ?? 0).toLocaleString()}
          </Typography>
        )
      )}
    </Box>
  )
}
