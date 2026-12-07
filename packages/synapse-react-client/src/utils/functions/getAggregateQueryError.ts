import {
  BelowThresholdErrorResponse,
  instanceOfBelowThresholdErrorResponse,
} from '@sage-bionetworks/synapse-client/generated/models/BelowThresholdErrorResponse'
import {
  instanceOfRowSuppressionErrorResponse,
  RowSuppressionErrorResponse,
} from '@sage-bionetworks/synapse-client/generated/models/RowSuppressionErrorResponse'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'

export type AggregateQueryError =
  | BelowThresholdErrorResponse
  | RowSuppressionErrorResponse

/**
 * Returns the server's error body when a table query was withheld because the caller has aggregate-only access: the
 * number of matching rows was below the suppression threshold (BELOW_THRESHOLD), or row results were requested
 * (ROW_SUPPRESSED). Returns undefined for any other error.
 */
export function getAggregateQueryError(
  error: unknown,
): AggregateQueryError | undefined {
  if (!(error instanceof SynapseClientError) || !error.errorResponse) {
    return undefined
  }
  const body: object = error.errorResponse
  return instanceOfBelowThresholdErrorResponse(body) ||
    instanceOfRowSuppressionErrorResponse(body)
    ? body
    : undefined
}
