import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { mockSubmissions } from '@/mocks/dataaccess/MockSubmission'
import { DataaccessSubmission } from '@sage-bionetworks/synapse-client'
import { cloneDeep } from 'lodash-es'

function createMockGovernanceState() {
  return {
    // The legacy submission fixtures have the same wire format as the generated type
    submissions: cloneDeep(
      mockSubmissions,
    ) as unknown as DataaccessSubmission[],
    accessorGroups: cloneDeep(mockAccessorGroups),
  }
}

/** The submissions and accessor groups the mock handlers read and change */
export const mockGovernanceState = createMockGovernanceState()

/** Restores the data the governance handlers change */
export function resetMockGovernanceData() {
  Object.assign(mockGovernanceState, createMockGovernanceState())
}
