import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { mockSubmissions } from '@/mocks/dataaccess/MockSubmission'
import { mockVerificationSubmissions } from '@/mocks/verification/mockVerificationSubmissions'
import { DataaccessSubmission } from '@sage-bionetworks/synapse-client'
import { cloneDeep } from 'lodash-es'

function createMockGovernanceState() {
  return {
    // The legacy submission fixtures have the same wire format as the generated type
    submissions: cloneDeep(
      mockSubmissions,
    ) as unknown as DataaccessSubmission[],
    accessorGroups: cloneDeep(mockAccessorGroups),
    verificationSubmissions: cloneDeep(mockVerificationSubmissions),
  }
}

/** The submissions, accessor groups and verification submissions the mock handlers read and change */
export const mockGovernanceState = createMockGovernanceState()

/** Restores the data the governance handlers change */
export function resetMockGovernanceData() {
  Object.assign(mockGovernanceState, createMockGovernanceState())
}
