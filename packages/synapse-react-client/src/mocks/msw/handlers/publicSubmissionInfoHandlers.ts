import { mockPublicSubmissionInfoByAccessRequirementId } from '@/mocks/dataaccess/mockPublicSubmissionInfo'
import {
  PublicSubmissionInfo,
  PublicSubmissionInfoPage,
  PublicSubmissionInfoPageRequest,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'

/**
 * Mocks POST /accessRequirement/{requirementId}/publicSubmissionInfo, returning `pageSize` rows
 * per page. An access requirement without rows responds as one whose submissions are not public.
 */
export function getPublicSubmissionInfoHandlers(
  backendOrigin: string,
  rowsByAccessRequirementId: Record<
    string,
    PublicSubmissionInfo[]
  > = mockPublicSubmissionInfoByAccessRequirementId,
  pageSize = 1,
) {
  return [
    http.post<{ id: string }, PublicSubmissionInfoPageRequest>(
      `${backendOrigin}/repo/v1/accessRequirement/:id/publicSubmissionInfo`,
      async ({ params, request }) => {
        const rows = rowsByAccessRequirementId[params.id]
        if (!rows) {
          return HttpResponse.json(
            {
              reason:
                'Cannot list public submission info for an access requirement whose approved submissions are not public.',
            },
            { status: 400 },
          )
        }
        const { nextPageToken } = await request.json()
        const offset = nextPageToken ? Number(nextPageToken) : 0
        const end = offset + pageSize
        const page: PublicSubmissionInfoPage = {
          results: rows.slice(offset, end),
          nextPageToken: end < rows.length ? String(end) : undefined,
        }
        return HttpResponse.json(page)
      },
    ),
  ]
}
