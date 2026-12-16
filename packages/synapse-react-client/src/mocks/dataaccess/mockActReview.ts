import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockJsonSchemaAR1 } from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { AccessorGroup } from '@sage-bionetworks/synapse-client'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
} from '../user/mock_user_profile'

const managedArId = String(mockManagedACTAccessRequirement.id)

export const mockAccessorGroups: AccessorGroup[] = [
  {
    accessRequirementId: managedArId,
    submitterId: String(MOCK_USER_ID),
    accessorIds: [String(MOCK_USER_ID), String(MOCK_USER_ID_2)],
    expiredOn: '2027-05-10T15:50:19.275Z',
  },
  {
    accessRequirementId: managedArId,
    submitterId: String(MOCK_USER_ID_2),
    accessorIds: [String(MOCK_USER_ID_2)],
    expiredOn: '2026-12-31T00:00:00.000Z',
  },
  {
    accessRequirementId: String(mockJsonSchemaAR1.id),
    submitterId: String(MOCK_USER_ID_3),
    accessorIds: [String(MOCK_USER_ID_3), String(MOCK_USER_ID)],
  },
]
