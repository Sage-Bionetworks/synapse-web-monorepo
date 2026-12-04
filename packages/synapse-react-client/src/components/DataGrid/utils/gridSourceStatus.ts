import { GridSourceStatus } from '@sage-bionetworks/synapse-client'

/**
 * Whether the user should import (PULL) the source's changes before applying their own.
 *
 * Every reported change counts, including NO_BASELINE and BASELINE_MISSING: without a baseline
 * the server cannot rule out changes, and a PULL establishes one.
 */
export function hasImportableChanges(status: GridSourceStatus): boolean {
  return (status.changes?.length ?? 0) > 0
}
