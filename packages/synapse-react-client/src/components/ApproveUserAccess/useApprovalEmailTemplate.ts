import { useGetQueryResultBundleWithAsyncStatus } from '@/synapse-queries/entity/useGetQueryResultBundle'
import { BUNDLE_MASK_QUERY_RESULTS } from '@/utils/SynapseConstants'
import { QueryBundleRequest } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'

/** ACT's table of approval email bodies, one row per dataset (SWC property `org.sagebionetworks.portal.act.synapse_storage_id`) */
export const ACT_APPROVAL_EMAIL_TABLE_ID = 'syn7444807'

export function getApprovalEmailTemplateSql(entityId: string) {
  return `SELECT "Email Body" FROM ${ACT_APPROVAL_EMAIL_TABLE_ID} WHERE "Dataset Id"='${entityId}'`
}

/**
 * The email ACT sends a user approved for the entity's data, from ACT's email table; '' when ACT has none for it.
 */
export function useApprovalEmailTemplate(entityId: string) {
  const request: QueryBundleRequest = useMemo(
    () => ({
      concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
      entityId: ACT_APPROVAL_EMAIL_TABLE_ID,
      query: { sql: getApprovalEmailTemplateSql(entityId), limit: 1 },
      partMask: BUNDLE_MASK_QUERY_RESULTS,
    }),
    [entityId],
  )
  const { data, isLoading, error } =
    useGetQueryResultBundleWithAsyncStatus(request)
  const emailTemplate =
    data?.responseBody?.queryResult?.queryResults.rows[0]?.values[0] ?? ''
  return { emailTemplate, isLoading, error }
}
