import type { GridRowValidationResults } from '@/components/DataGrid/DataGridTypes'
import type { JsonNode, VecNode } from 'json-joy/lib/json-crdt'
import { getRowDataNode, getRowValidationNode } from './gridRowNodes'
import { computeRowDataHash } from './rowDataHash'

/**
 * Determines if the validation results for a given row are up to date: the results were computed from the row's
 * current data.
 */
export function isValidationUpToDateForRow(rowNode: JsonNode | undefined) {
  const validationNode = getRowValidationNode(rowNode)
  if (!validationNode) {
    // There is no validation status node. It may be added after the first validation run, or there may not be a bound schema.
    return false
  }

  const dataNode = getRowDataNode(rowNode)
  const { dataHash } = (validationNode.view() ??
    {}) as Partial<GridRowValidationResults>
  if (typeof dataHash === 'string') {
    return dataHash === computeRowDataHash(dataNode)
  }
  return isValidationNewerThanData(validationNode.id.time, dataNode)
}

/**
 * The check for results written before results recorded their data hash. It can call a result current when the row
 * was edited while the result was computed, because a result's ID comes from the server's validation replica.
 */
function isValidationNewerThanData(
  validationTime: number,
  dataNode: VecNode | undefined,
) {
  if (!dataNode) {
    return true
  }
  // A vector slot's id is the id of the constant last written there. If the validation constant is newer than every slot,
  // no data has been modified since the last validation.
  for (let i = 0; i < dataNode.length(); i++) {
    if ((dataNode.val(i)?.time ?? 0) > validationTime) {
      return false
    }
  }
  return true
}
