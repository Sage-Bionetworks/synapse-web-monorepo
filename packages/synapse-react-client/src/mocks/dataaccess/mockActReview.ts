import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockJsonSchemaAR1 } from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import {
  AccessApprovalNotification,
  AccessApprovalNotificationNotificationTypeEnum,
  AccessorGroup,
  OpenSubmission,
} from '@sage-bionetworks/synapse-client'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
} from '../user/mock_user_profile'

/** The discussion thread of `mockSubmittedSubmission` */
export const MOCK_SUBMISSION_THREAD_ID = '7001'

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

/** Accessor groups per page of the mock `accessApproval/group` service */
export const MOCK_ACCESSOR_GROUPS_PAGE_SIZE = 2

export const mockOpenSubmissions: OpenSubmission[] = [
  { accessRequirementId: managedArId, numberOfSubmittedSubmission: 2 },
  {
    accessRequirementId: String(mockJsonSchemaAR1.id),
    numberOfSubmittedSubmission: 1,
  },
]

export const mockAccessApprovalNotifications: AccessApprovalNotification[] = [
  {
    notificationType:
      AccessApprovalNotificationNotificationTypeEnum.FIRST_RENEWAL_REMINDER,
    requirementId: mockManagedACTAccessRequirement.id,
    recipientId: MOCK_USER_ID,
    sentOn: '2026-11-10T15:50:19.275Z',
  },
  {
    notificationType: AccessApprovalNotificationNotificationTypeEnum.REVOCATION,
    requirementId: mockManagedACTAccessRequirement.id,
    recipientId: MOCK_USER_ID_2,
    sentOn: '2026-12-01T08:00:00.000Z',
  },
]
