import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { DialogBase } from '@/components/DialogBase'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import type { WikiPageActionName } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import { useUpdateCurrentEntity } from '@/synapse-queries/entity/useEntity'
import { useCreateGridSession } from '@/synapse-queries/grid/useGridSession'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { REPORT_VIOLATION_URL } from '@/utils/SynapseConstants'
import { Stack, Typography } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  FileHandle,
  Table,
} from '@sage-bionetworks/synapse-types'
import { MouseEvent, ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import EntityActionDialogs, {
  ENTITY_ACTION_DIALOG_NAMES,
  EntityActionDialogName,
} from './EntityActionDialogs'
import { EntityActionHost } from './EntityActionHost'
import { ENTITY_ACTION_GUARDS, GuardedActionName } from './entityActionGuards'
import {
  getAccessRequirementsPath,
  getGridSessionPath,
} from './entityActionPaths'
import {
  EntityActionStateName,
  getStaleVersionErrorMessage,
} from './entityActionStates'
import { EntityActionPreflight } from './useEntityActionPreflight'
import { useNavigationAction } from './useNavigationAction'

export const CREATING_WORKING_COPY_TITLE = 'Loading...'
export const CREATING_WORKING_COPY_MESSAGE = 'Creating Working Copy...'
export const getFullTextSearchToggledMessage = (
  isSearchEnabled: boolean,
  entityTypeName: string,
) =>
  `${isSearchEnabled ? 'Enabled' : 'Disabled'} full text search for this ${entityTypeName}`

export type EntityActionHandler = Pick<
  ActionConfiguration,
  'onClick' | 'href' | 'disabled'
>

export type UseEntityActionHandlersOptions = {
  /** The entity at the version being shown; undefined until it loads */
  bundle: EntityBundle | undefined
  /** The version being shown; undefined for the current version */
  versionNumber?: number
  /** Whether the page shows the entity's current version rather than an older one */
  isCurrentVersion: boolean
  /** The entity's type as the menu names it */
  entityTypeName: string
  /** The project's challenge, which Delete Challenge deletes */
  challengeId?: string | null
  /** The file's data file handle, which Edit File Metadata edits */
  dataFileHandle?: FileHandle
  preflight: EntityActionPreflight
  host: EntityActionHost
}

export type EntityActionHandlers = {
  /** What each action the entity's action logic owns does when chosen; actions a host owns have none */
  handlers: Partial<Record<EntityActionStateName, EntityActionHandler>>
  /** Render once; holds the dialogs the actions open */
  dialogs: ReactNode
}

/**
 * What SynapseWebClient did when each entity action was chosen: the checks in `ENTITY_ACTION_GUARDS` (sign in,
 * certification, the version shown), then the dialog it opened, the page it went to or the change it made.
 */
export function useEntityActionHandlers(
  options: UseEntityActionHandlersOptions,
): EntityActionHandlers {
  const {
    bundle,
    versionNumber,
    isCurrentVersion,
    entityTypeName,
    challengeId,
    dataFileHandle,
    preflight,
    host,
  } = options
  const navigate = useNavigate()
  const linkTo = useNavigationAction()
  const [openDialog, setOpenDialog] = useState<EntityActionDialogName>()

  const { mutate: updateCurrentTable } = useUpdateCurrentEntity<Table>({
    onSuccess: ({ updatedEntity }) => {
      host.onEntityUpdated?.(updatedEntity.id!)
      displayToast(
        getFullTextSearchToggledMessage(
          Boolean(updatedEntity.isSearchEnabled),
          entityTypeName,
        ),
        'success',
      )
    },
    onError: error => displayToast(error.reason, 'danger'),
  })

  const { mutate: createGridSession, isPending: isCreatingGridSession } =
    useCreateGridSession({
      onSuccess: response =>
        void navigate(getGridSessionPath(response.gridSession!.sessionId!)),
      onError: error => displayToast(error.reason, 'danger'),
    })

  if (!bundle) {
    return { handlers: {}, dialogs: null }
  }

  const { entity, entityType } = bundle
  const entityId = entity.id!

  /** Runs the action once the checks SynapseWebClient made before it pass */
  const guarded =
    (
      name: Exclude<GuardedActionName, WikiPageActionName>,
      action: () => void,
    ) =>
    () => {
      const guard = ENTITY_ACTION_GUARDS[name]
      const staleVersionError = getStaleVersionErrorMessage(name, {
        entityType,
        isCurrentVersion,
        isLatestVersion: isVersionableEntity(entity)
          ? entity.isLatestVersion
          : undefined,
      })
      if (staleVersionError) {
        displayToast(staleVersionError, 'danger')
      } else {
        preflight.runChecked(guard.preflight, action)
      }
    }

  const handlers: EntityActionHandlers['handlers'] = {
    TOGGLE_FULL_TEXT_SEARCH: {
      // The page may show an older version; the setting belongs to the current one
      onClick: guarded('TOGGLE_FULL_TEXT_SEARCH', () =>
        updateCurrentTable({
          entityId,
          change: table => ({
            ...table,
            isSearchEnabled: !table.isSearchEnabled,
          }),
        }),
      ),
    },
    MANAGE_ACCESS_REQUIREMENTS: linkTo(getAccessRequirementsPath(entityId)),
    REPORT_VIOLATION: {
      href: REPORT_VIOLATION_URL,
      onClick: (e: MouseEvent) => {
        e.preventDefault()
        window.open(REPORT_VIOLATION_URL, '_blank', 'noopener')
      },
    },
  }
  for (const name of ENTITY_ACTION_DIALOG_NAMES) {
    handlers[name] = { onClick: guarded(name, () => setOpenDialog(name)) }
  }
  // A table or view's working copy starts from the query on screen, so the page showing it owns that action
  if (entityType === EntityType.recordset) {
    handlers.CREATE_NEW_GRID = {
      disabled: isCreatingGridSession,
      onClick: () =>
        createGridSession({
          concreteType: 'org.sagebionetworks.repo.model.grid.CreateGridRequest',
          recordSetId: entityId,
        }),
    }
  }

  const dialogs = (
    <>
      <EntityActionDialogs
        openDialog={openDialog}
        onClose={() => setOpenDialog(undefined)}
        bundle={bundle}
        versionNumber={versionNumber}
        entityTypeName={entityTypeName}
        challengeId={challengeId}
        dataFileHandle={dataFileHandle}
        host={host}
      />
      <DialogBase
        open={isCreatingGridSession}
        title={CREATING_WORKING_COPY_TITLE}
        hasCloseButton={false}
        maxWidth="xs"
        onCancel={() => {}}
        content={
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <SynapseSpinner />
            <Typography>{CREATING_WORKING_COPY_MESSAGE}</Typography>
          </Stack>
        }
      />
    </>
  )

  return { handlers, dialogs }
}
