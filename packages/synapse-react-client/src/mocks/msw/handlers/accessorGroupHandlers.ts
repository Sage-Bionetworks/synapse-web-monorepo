import {
  MOCK_ACCESSOR_GROUPS_PAGE_SIZE,
  mockAccessApprovalNotifications,
} from '@/mocks/dataaccess/mockActReview'
import { ACCESS_APPROVAL } from '@/utils/APIConstants'
import {
  AccessApprovalNotificationRequest,
  AccessorGroupRequest,
  AccessorGroupResponse,
  AccessorGroupRevokeRequest,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { mockGovernanceState } from './governanceMockState'

/** The ACT's review of current access: list and revoke accessor groups, and their approval notifications */
export function getAccessorGroupHandlers(backendOrigin: string) {
  return [
    http.post<never, AccessorGroupRequest>(
      `${backendOrigin}${ACCESS_APPROVAL}/group`,
      async ({ request }) => {
        const {
          accessRequirementId,
          submitterId,
          accessorId,
          expireBefore,
          nextPageToken,
        } = await request.json()
        const matches = mockGovernanceState.accessorGroups.filter(
          group =>
            (accessRequirementId == null ||
              group.accessRequirementId === accessRequirementId) &&
            (submitterId == null || group.submitterId === submitterId) &&
            (accessorId == null || group.accessorIds?.includes(accessorId)) &&
            (expireBefore == null ||
              (group.expiredOn != null &&
                Date.parse(group.expiredOn) < Date.parse(expireBefore))),
        )
        // The token is the offset of the next page
        const offset = Number(nextPageToken ?? 0)
        const nextOffset = offset + MOCK_ACCESSOR_GROUPS_PAGE_SIZE
        const response: AccessorGroupResponse = {
          results: matches.slice(offset, nextOffset),
          nextPageToken:
            nextOffset < matches.length ? String(nextOffset) : undefined,
        }
        return HttpResponse.json(response)
      },
    ),
    http.put<never, AccessorGroupRevokeRequest>(
      `${backendOrigin}${ACCESS_APPROVAL}/group/revoke`,
      async ({ request }) => {
        const { accessRequirementId, submitterId } = await request.json()
        mockGovernanceState.accessorGroups =
          mockGovernanceState.accessorGroups.filter(
            group =>
              group.accessRequirementId !== accessRequirementId ||
              group.submitterId !== submitterId,
          )
        return new HttpResponse(null, { status: 200 })
      },
    ),
    http.post<never, AccessApprovalNotificationRequest>(
      `${backendOrigin}${ACCESS_APPROVAL}/notifications`,
      async ({ request }) => {
        const { requirementId, recipientIds } = await request.json()
        return HttpResponse.json({
          requirementId,
          results: mockAccessApprovalNotifications.filter(
            notification =>
              notification.requirementId === requirementId &&
              recipientIds?.includes(notification.recipientId!),
          ),
        })
      },
    ),
  ]
}
