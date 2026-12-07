import { EntityType, GridSourceStatus } from '@sage-bionetworks/synapse-client'

/**
 * How often a grid's source status and session are re-read while the grid is open, so that changes
 * made to the source, and imports made by collaborators, surface without the user having to act.
 */
export const GRID_SOURCE_POLL_INTERVAL_MS = 60_000

/** Which prompt, if any, to show about source changes that the grid has not imported. */
export type GridSourceSyncPrompt = 'hidden' | 'dialog' | 'banner'

/** Where the import dialog is in its lifecycle, for one grid session. */
export type ImportDialogState =
  | 'awaitingStatus'
  | 'notRequested'
  | 'open'
  | 'closed'

export type ImportDialogEvent =
  | { type: 'statusRead'; hasImportableChanges: boolean }
  | { type: 'submitBlocked' }
  /** The user dismissed the dialog or imported the changes */
  | { type: 'closed' }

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
 * Opens the import dialog when the source already has changes as the user arrives, or when the
 * user tries to apply their changes and the source turns out to have some.
 */
export function importDialogReducer(
  state: ImportDialogState,
  event: ImportDialogEvent,
): ImportDialogState {
  switch (event.type) {
    case 'statusRead':
      // Only the first status decides. Changes found later, while the user is working, are
      // reported with the banner rather than by interrupting them.
      if (state !== 'awaitingStatus') {
        return state
      }
      return event.hasImportableChanges ? 'open' : 'notRequested'
    case 'submitBlocked':
      return 'open'
    case 'closed':
      return 'closed'
  }
}

/**
 * Chooses the prompt for source changes: the dialog while it is open, and otherwise a banner that
 * keeps reminding the user until the changes are imported.
 */
export function getPrompt(args: {
  /** Whether a prompt can be shown yet, e.g. once the grid has loaded */
  canPrompt: boolean
  hasImportableChanges: boolean
  dialogState: ImportDialogState
}): GridSourceSyncPrompt {
  const { canPrompt, hasImportableChanges, dialogState } = args
  if (!canPrompt || !hasImportableChanges) {
    return 'hidden'
  }
  return dialogState === 'open' ? 'dialog' : 'banner'
}
