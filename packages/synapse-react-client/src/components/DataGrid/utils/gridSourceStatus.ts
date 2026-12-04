import { EntityType, GridSourceStatus } from '@sage-bionetworks/synapse-client'

/** Which prompt, if any, to show about source changes that the grid has not imported. */
export type GridSourceSyncPrompt = 'hidden' | 'dialog' | 'banner'

/**
 * Whether a grid sourced from this entity type can import (PULL) the source's changes on their own,
 * and so reports a source status to check before applying the grid's changes.
 */
export function isPullSupported(
  sourceEntityType: EntityType | undefined,
): boolean {
  // At this time, only RecordSet sync supports PULL, and only a RecordSet source reports its status.
  return sourceEntityType === EntityType.recordset
}

/**
 * Whether the user should import (PULL) the source's changes before applying their own.
 *
 * Every reported change counts, including NO_BASELINE and BASELINE_MISSING: without a baseline
 * the server cannot rule out changes, and a PULL establishes one.
 */
export function hasImportableChanges(status: GridSourceStatus): boolean {
  return (status.changes?.length ?? 0) > 0
}

/**
 * Chooses the prompt for source changes. The dialog interrupts the user once; after they close it,
 * a banner keeps reminding them until the changes are imported.
 */
export function getPrompt(args: {
  /** Whether a prompt can be shown yet, e.g. once the grid has loaded */
  canPrompt: boolean
  hasImportableChanges: boolean
  /** Whether the user has closed the dialog, by dismissing it or by importing */
  isDialogClosed: boolean
}): GridSourceSyncPrompt {
  const { canPrompt, hasImportableChanges, isDialogClosed } = args
  if (!canPrompt || !hasImportableChanges) {
    return 'hidden'
  }
  return isDialogClosed ? 'banner' : 'dialog'
}
