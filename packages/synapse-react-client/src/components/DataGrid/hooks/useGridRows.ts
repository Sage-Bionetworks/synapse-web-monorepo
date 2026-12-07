import type {
  DataGridRow,
  GridModel,
  GridModelSnapshot,
} from '@/components/DataGrid/DataGridTypes'
import {
  createGridRowsBuilder,
  type ReplicaUserMap,
} from '@/components/DataGrid/utils/gridRows'
import { useMemo } from 'react'

/**
 * Returns the rows of `modelSnapshot` for DataSheetGrid, with per-cell change attribution. A row that a model change
 * does not touch keeps its object, and a change that touches no row returns the previous array.
 * @param model the grid's model
 * @param modelSnapshot the latest snapshot of `model`
 * @param replicaUserMap the known replicas, by replica id
 */
export function useGridRows(
  model: GridModel | null,
  modelSnapshot: GridModelSnapshot | null | undefined,
  replicaUserMap: ReplicaUserMap,
): DataGridRow[] {
  // A new model is a new session, so it gets a builder with an empty cache. If React discards the memoized builder, the
  // next call rebuilds every row, with the same result.
  const buildGridRows = useMemo(
    () => (model ? createGridRowsBuilder(model) : null),
    [model],
  )
  return useMemo(
    () =>
      buildGridRows && modelSnapshot
        ? buildGridRows(modelSnapshot, replicaUserMap)
        : [],
    [buildGridRows, modelSnapshot, replicaUserMap],
  )
}
