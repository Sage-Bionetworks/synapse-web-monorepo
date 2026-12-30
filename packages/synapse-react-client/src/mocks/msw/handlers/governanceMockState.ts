import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { cloneDeep } from 'lodash-es'

function createMockGovernanceState() {
  return {
    accessorGroups: cloneDeep(mockAccessorGroups),
  }
}

/** The accessor groups the mock handlers read and change */
export const mockGovernanceState = createMockGovernanceState()

/** Restores the data the governance handlers change */
export function resetMockGovernanceData() {
  Object.assign(mockGovernanceState, createMockGovernanceState())
}
