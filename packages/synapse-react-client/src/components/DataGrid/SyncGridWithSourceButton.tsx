import GridMenuButton from '@/components/DataGrid/components/GridMenuButton/GridMenuButton'
import GridSourceUpdatedNotification, {
  IMPORT_LATEST_CHANGES_TEXT,
} from '@/components/DataGrid/components/GridSourceUpdatedNotification'
import useMergeGridWithSource, {
  GridSourceOutdatedError,
  MergeGridWithSource,
} from '@/components/DataGrid/useMergeGridWithSource'
import {
  getPrompt,
  GRID_SOURCE_POLL_INTERVAL_MS,
  hasImportableChanges,
  importDialogReducer,
  isPullSupported,
} from '@/components/DataGrid/utils/gridSourceStatus'
import { displayToast } from '@/components/index'
import { useGetEntity } from '@/synapse-queries'
import { useGetGridSourceStatus } from '@/synapse-queries/grid/useGridSession'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import CloudDownloadTwoTone from '@mui/icons-material/CloudDownloadTwoTone'
import CloudSyncTwoTone from '@mui/icons-material/CloudSyncTwoTone'
import { Skeleton, Tooltip } from '@mui/material'
import {
  EntityType,
  EntityUpdateResults,
  GridSession,
  instanceOfEntityUpdateResults,
  instanceOfUploadToTableResult,
  SynchronizeGridResponse,
  TableUpdateTransactionResponse,
} from '@sage-bionetworks/synapse-client'
import { SyncType } from '@sage-bionetworks/synapse-client/generated/models/SyncType'
import { useReducer } from 'react'

export const SYNC_CHANGES_LABEL = 'Sync changes'

export type SyncGridWithSourceButtonProps = {
  gridSession: GridSession
  /** Whether the user can be prompted to import source changes yet, e.g. once the grid has loaded. Defaults to true. */
  canPrompt?: boolean
}

/**
 * Merges a grid session with its source. When the source has changes the grid has not imported,
 * offers to import them instead, and prompts the user to do so with a dialog, then a banner in the
 * lower right of the nearest positioned ancestor.
 *
 * Holds the prompt's state for one session, so give it a `key` of the session ID.
 */
export default function SyncGridWithSourceButton(
  props: SyncGridWithSourceButtonProps,
) {
  const { gridSession, canPrompt = true } = props
  const [dialogState, dispatchDialogEvent] = useReducer(
    importDialogReducer,
    'awaitingStatus',
  )

  const { data: entity, isLoading: entityLoading } = useGetEntity(
    gridSession.sourceEntityId,
  )

  const sourceEntityType = entity?.concreteType
    ? convertToEntityType(entity.concreteType)
    : undefined

  const isSourcePullSupported = isPullSupported(sourceEntityType)

  const { data: sourceStatus, isLoading: sourceStatusIsLoading } =
    useGetGridSourceStatus(gridSession.sessionId ?? '', {
      enabled: isSourcePullSupported && !!gridSession.sessionId,
      refetchInterval: GRID_SOURCE_POLL_INTERVAL_MS,
      refetchOnWindowFocus: true,
    })

  // Recorded during render rather than in an effect, so the first prompt doesn't flash the banner
  // before the dialog. The reducer ignores every status after the first.
  if (dialogState === 'awaitingStatus' && sourceStatus !== undefined) {
    dispatchDialogEvent({
      type: 'statusRead',
      hasImportableChanges: hasImportableChanges(sourceStatus),
    })
  }

  const { mutate: mergeGrid, isPending } = useMergeGridWithSource({
    onSuccess: (result, variables) => {
      switch (result.type) {
        case 'synchronize':
          onSynchronizeSuccess(result.data, variables.syncType)
          break
        case 'tableUpdateTransaction':
          onMergeTableSuccess(result.data)
          break
        default:
          result satisfies never
      }
      if (variables.syncType === 'PULL') {
        dispatchDialogEvent({ type: 'closed' })
      }
    },
    onError: e => {
      if (e instanceof GridSourceOutdatedError) {
        // The re-check updated the cached status, so the button now offers the import as well
        dispatchDialogEvent({ type: 'submitBlocked' })
        return
      }
      displayToast(e.message, 'danger')
    },
  })

  // If the source has changes the grid has not imported, we have the user PULL them before
  // enabling a full PULL_PUSH, so they have an opportunity to handle and fix unexpected merge
  // outcomes.
  const shouldPull =
    isSourcePullSupported &&
    sourceStatus !== undefined &&
    hasImportableChanges(sourceStatus)

  const { buttonText, tooltipText } = getSyncButtonLabels(
    shouldPull,
    sourceEntityType,
  )

  const isLoadingPrerequisiteData = entityLoading || sourceStatusIsLoading

  if (isLoadingPrerequisiteData) {
    return <Skeleton width="100px" />
  }

  const importChanges = () => {
    mergeGrid(buildMergeGridVariables(gridSession, sourceEntityType, true))
  }

  return (
    <>
      <Tooltip title={tooltipText} describeChild>
        <GridMenuButton
          startIcon={
            shouldPull ? <CloudDownloadTwoTone /> : <CloudSyncTwoTone />
          }
          loading={isPending}
          onClick={() => {
            mergeGrid(
              buildMergeGridVariables(
                gridSession,
                sourceEntityType,
                shouldPull,
              ),
            )
          }}
          variant="contained"
        >
          {buttonText}
        </GridMenuButton>
      </Tooltip>
      <GridSourceUpdatedNotification
        prompt={getPrompt({
          canPrompt,
          hasImportableChanges: shouldPull,
          dialogState,
        })}
        changes={sourceStatus?.changes ?? []}
        isPending={isPending}
        onImport={importChanges}
        onDismiss={() => dispatchDialogEvent({ type: 'closed' })}
      />
    </>
  )
}

/**
 * Determines the button label and tooltip copy for the sync button based on whether the
 * user should PULL before PULL_PUSH, and the source entity's type.
 */
export function getSyncButtonLabels(
  shouldPull: boolean,
  sourceEntityType: EntityType | undefined,
): { buttonText: string; tooltipText: string } {
  if (shouldPull) {
    return {
      buttonText: IMPORT_LATEST_CHANGES_TEXT,
      tooltipText:
        'Imports any recent changes into this Curator session. Your changes will not yet be applied.',
    }
  }
  if (sourceEntityType === EntityType.table) {
    return {
      buttonText: 'Apply changes',
      tooltipText:
        'Applies any changes made in this Curator session to the source',
    }
  }
  return {
    buttonText: SYNC_CHANGES_LABEL,
    tooltipText:
      'Applies any changes made in this Curator session, and imports any recent changes into this Curator session.',
  }
}

/**
 * Builds the variables passed to the merge grid mutation for the given grid session,
 * source entity type, and whether the user should PULL before PULL_PUSH.
 */
export function buildMergeGridVariables(
  gridSession: GridSession,
  sourceEntityType: EntityType | undefined,
  shouldPull: boolean,
): MergeGridWithSource {
  return {
    gridSessionId: gridSession.sessionId!,
    sourceEntityId: gridSession.sourceEntityId!,
    sourceEntityType,
    syncType: shouldPull ? 'PULL' : 'PULL_PUSH',
  }
}

export function onSynchronizeSuccess(
  result: SynchronizeGridResponse,
  syncType?: SyncType,
) {
  if (result.errorMessages == null || result.errorMessages.length === 0) {
    if (syncType === 'PULL') {
      displayToast('Successfully imported latest changes.', 'success')
    } else {
      displayToast('Successfully synchronized changes.', 'success')
    }
  } else {
    displayToast(
      <ul>
        {result.errorMessages.map((msg, index) => (
          <li key={index}>{msg}</li>
        ))}
      </ul>,
      'warning',
      { title: 'Some changes could not be applied' },
    )
  }
}

function onMergeTableSuccess(result: TableUpdateTransactionResponse) {
  if (result.results?.length) {
    // There should only be one result since the CSV upload is done in one step
    const updateResult = result.results[0]
    if (instanceOfEntityUpdateResults(updateResult)) {
      // This is an update to the contents of a View
      const failureMessages =
        getEntityUpdateResultsErrorMessages(updateResult).join('\n')

      if (failureMessages) {
        displayToast(
          `Some changes could not be applied:\n${failureMessages}`,
          'danger',
        )
      } else {
        displayToast('Changes applied successfully', 'success')
      }
    } else if (instanceOfUploadToTableResult(updateResult)) {
      // This is an update to a TableEntity
      const rowsUpdatedStr = updateResult.rowsProcessed?.toLocaleString()
      displayToast(`Successfully updated ${rowsUpdatedStr} rows.`, 'success')
    }
  }
}

function getEntityUpdateResultsErrorMessages(
  results: EntityUpdateResults,
): string[] {
  return (
    results.updateResults
      ?.filter(e => !!e.failureCode)
      .map(
        r => `${r.entityId}: ${r.failureMessage} (code: ${r.failureCode})`,
      ) ?? []
  )
}
