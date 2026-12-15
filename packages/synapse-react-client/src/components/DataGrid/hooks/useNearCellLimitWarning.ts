import {
  getGridCellUsage,
  GRID_CELL_LIMIT_LABEL,
  GridCellUsageLevel,
  GridSize,
} from '@/components/DataGrid/utils/gridCellUsage'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useEffect, useRef } from 'react'

export const NEAR_CELL_LIMIT_WARNING_TITLE = 'Your grid is getting large'

export function getNearCellLimitWarningMessage(cellCount: number) {
  return `This grid has ${cellCount.toLocaleString()} cells and is nearing the ${GRID_CELL_LIMIT_LABEL} cell limit. You can keep adding data, but very large grids may become slow or unstable.`
}

export type NearCellLimitWarningState = {
  /** The level of the loaded grid when last seen, or `null` while the grid hasn't loaded */
  lastLevel: GridCellUsageLevel | null
  shouldWarn: boolean
}

/**
 * Whether the grid's level, now `level`, calls for a warning, and the level to compare the next
 * one with. Only a change into `'nearLimit'` warns. The first level seen once the grid loads is the
 * size it opened at, which isn't a change.
 */
export function getNearCellLimitWarningState(
  lastLevel: GridCellUsageLevel | null,
  level: GridCellUsageLevel,
  isLoaded: boolean,
): NearCellLimitWarningState {
  if (!isLoaded) {
    return { lastLevel: null, shouldWarn: false }
  }
  const wasBelowNearLimit = lastLevel != null && lastLevel !== 'nearLimit'
  return {
    lastLevel: level,
    shouldWarn: wasBelowNearLimit && level === 'nearLimit',
  }
}

/**
 * Warns in a toast each time a change takes the grid near the cell limit. The change can be the
 * user's, a collaborator's or the agent's. The warning doesn't block the change. A new warning
 * replaces the last one, and the warning closes when the grid unloads or unmounts.
 *
 * @param gridSize the grid's size, from `getGridSize`
 * @param isLoaded whether the grid has loaded. A grid that opens near the limit is warned about
 *   only once it drops back and then goes near the limit again.
 */
export function useNearCellLimitWarning(gridSize: GridSize, isLoaded: boolean) {
  const { cellCount, level } = getGridCellUsage(gridSize)
  const lastLevelRef = useRef<GridCellUsageLevel | null>(null)
  const closeWarningRef = useRef<(() => void) | null>(null)

  // An effect rather than a change callback, since collaborators' and the agent's changes arrive
  // with the model and don't pass through a callback here
  useEffect(() => {
    const { lastLevel, shouldWarn } = getNearCellLimitWarningState(
      lastLevelRef.current,
      level,
      isLoaded,
    )
    lastLevelRef.current = lastLevel
    if (shouldWarn || !isLoaded) {
      closeWarningRef.current?.()
      closeWarningRef.current = null
    }
    if (shouldWarn) {
      closeWarningRef.current = displayToast(
        getNearCellLimitWarningMessage(cellCount),
        'warning',
        { title: NEAR_CELL_LIMIT_WARNING_TITLE },
      )
    }
  }, [isLoaded, level, cellCount])

  useEffect(() => () => closeWarningRef.current?.(), [])
}
