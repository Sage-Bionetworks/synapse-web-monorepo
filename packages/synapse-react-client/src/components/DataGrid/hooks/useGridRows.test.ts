import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { GridModel, GridModelSnapshot } from '../DataGridTypes'
import { applyModelChange } from '../utils/applyModelChange'
import createTestModel from '../utils/createTestModel'
import { GRID_ROW_REACT_KEY_PROPERTY } from '../utils/DataGridUtils'
import type { ReplicaUserMap } from '../utils/gridRows'
import logicalTimestampToString from '../utils/logicalTimestampToString'
import { useGridRows } from './useGridRows'

const SID = 42
const NO_REPLICAS: ReplicaUserMap = new Map()

type Props = {
  model: GridModel | null
  modelSnapshot: GridModelSnapshot | null
}

function renderUseGridRows(initialProps: Props) {
  return renderHook(
    ({ model, modelSnapshot }: Props) =>
      useGridRows(model, modelSnapshot, NO_REPLICAS),
    { initialProps },
  )
}

describe('useGridRows', () => {
  it('returns no rows without a model', () => {
    const { result } = renderUseGridRows({ model: null, modelSnapshot: null })

    expect(result.current).toEqual([])
  })

  it('returns no rows without a snapshot', () => {
    const model = createTestModel(2, 2, SID)

    const { result } = renderUseGridRows({ model, modelSnapshot: null })

    expect(result.current).toEqual([])
  })

  it('returns the previous rows for a snapshot whose change touches no row', () => {
    const model = createTestModel(2, 2, SID)
    const { result, rerender } = renderUseGridRows({
      model,
      modelSnapshot: model.api.getSnapshot(),
    })
    const before = result.current

    applyModelChange(
      model,
      {
        type: 'SET_SELECTION',
        replicaId: String(SID),
        selection: { rowSelectAll: true },
      },
      {},
    )
    rerender({ model, modelSnapshot: model.api.getSnapshot() })

    expect(result.current).toHaveLength(2)
    expect(result.current).toBe(before)
  })

  it('returns the rows of a new model', () => {
    const firstModel = createTestModel(2, 2, SID)
    const { result, rerender } = renderUseGridRows({
      model: firstModel,
      modelSnapshot: firstModel.api.getSnapshot(),
    })

    const nextModel = createTestModel(3, 2, SID + 1)
    rerender({ model: nextModel, modelSnapshot: nextModel.api.getSnapshot() })

    expect(result.current.map(row => row[GRID_ROW_REACT_KEY_PROPERTY])).toEqual(
      ['0', '1', '2'].map(rowIndex =>
        logicalTimestampToString(nextModel.api.obj(['rows', rowIndex]).node.id),
      ),
    )
  })
})
