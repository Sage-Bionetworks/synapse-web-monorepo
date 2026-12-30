import type {
  ActionConfiguration,
  EntityActionMenuLayout,
  MenuConfigurationMap,
} from '@/components/entity/page/action_menu/EntityActionMenu'
import { useWikiPageActions } from '@/components/Wiki/WikiPageActions/useWikiPageActions'
import { WikiPageActionName } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import { useGetRestrictionInformation } from '@/synapse-queries/dataaccess/useRestrictionInformation'
import { useGetAddToDownloadListStats } from '@/synapse-queries/download/useDownloadList'
import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import { useGetEntityActionsRequired } from '@/synapse-queries/entity/useGetEntityActionsRequired'
import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { useGetCurrentUserBundle } from '@/synapse-queries/user/useUserBundle'
import type { WikiPageOrRootReference } from '@/synapse-queries/wiki/WikiPageReference'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { isEntityView } from '@/utils/functions/EntityTypeUtils'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { isFileEntity } from '@/utils/types/IsType'
import {
  AddToDownloadListStatsRequest,
  EntityType,
} from '@sage-bionetworks/synapse-client'
import {
  ObjectType,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-types'
import { MouseEvent, ReactNode, useEffect, useMemo, useRef } from 'react'
import { getDefaultActionConfigurations } from './defaultActionConfigurations'
import { useEntityDownloadActions } from './download/useEntityDownloadActions'
import { EntityActionHost } from './EntityActionHost'
import { getEntityActionMenuLayout } from './entityActionMenuLayouts'
import { ENTITY_ACTION_GUARDS } from './entityActionGuards'
import {
  EntityActionConfigurationMap,
  EntityActionName,
  HOST_OWNED_ENTITY_ACTIONS,
  isHostOwnedEntityAction,
} from './entityActionNames'
import {
  EntityActionStateName,
  getDataFileHandle,
  getDownloadMenuConfiguration,
  getEntityActionStates,
  getEntityActionStatesInput,
  getEntityTypeDisplayName,
  isContainerOnFilesTab,
  isEntityWikiShown,
} from './entityActionStates'
import { useEntityActionHandlers } from './useEntityActionHandlers'
import { useEntityActionPreflight } from './useEntityActionPreflight'

/** The page asking the menu to run one of its actions as if it were chosen; each new `id` asks again */
export type EntityActionRequest = {
  name: EntityActionName
  id: number
}

export type UseEntityActionsOptions = {
  entityId: string
  /** The version shown; undefined for the current version */
  versionNumber?: number
  /** Whether the menu is for the entity's current version; defaults to true */
  isCurrentVersion?: boolean
  /** The project area whose menu this is; undefined for an entity's own menu, including a project's */
  area?: EntityArea
  /** The wiki page shown; undefined for the root page */
  wikiPageId?: string
  host: EntityActionHost
  /**
   * The clicks of the actions that open UI on the host's page (`HOST_OWNED_ENTITY_ACTIONS`: table schema, scope,
   * items, bulk edit, a working copy of the query on screen, version history, evaluation queues, the wiki's page
   * order editor), and any other overrides. Merged last over the computed configuration, so they may set any of an
   * action's fields. A host-owned action the host gives no `onClick` or `href` is hidden.
   */
  hostActions?: EntityActionConfigurationMap
  /**
   * Runs the named action as a click on it would, with the same checks, once the menu has loaded and if the action
   * is shown and enabled. Lets the page open what the menu owns, such as its dialogs.
   */
  actionRequest?: EntityActionRequest
}

export type UseEntityActionsResult = {
  /** Every action, hidden unless it applies */
  actionConfiguration: Record<EntityActionName, ActionConfiguration>
  menuConfiguration: MenuConfigurationMap
  layout: EntityActionMenuLayout
  /** Render once next to the menu; holds the dialogs the actions open */
  dialogs: ReactNode
  /** Render where a project's or folder's files are listed; asks to confirm adding them to the Download List */
  addToDownloadListConfirmation: ReactNode
  /** True until every fact the actions depend on is known */
  isLoading: boolean
}

/**
 * Every action SynapseWebClient's entity action menu offered for an entity (or a project area), with its rules for
 * when each is shown and enabled and what it does when chosen, ready for `EntityActionMenu`.
 */
export function useEntityActions(
  options: UseEntityActionsOptions,
): UseEntityActionsResult {
  const {
    entityId,
    versionNumber,
    isCurrentVersion = true,
    area,
    wikiPageId,
    host,
    hostActions,
    actionRequest,
  } = options
  const { accessToken } = useSynapseContext()
  const isLoggedIn = Boolean(accessToken)

  const { data: bundle, isLoading: isLoadingBundle } = useGetEntityBundle(
    entityId,
    versionNumber,
  )
  const entity = bundle?.entity
  const entityType = bundle?.entityType
  const permissions = bundle?.permissions

  const {
    data: userBundle,
    isError: isUserBundleError,
    isLoading: isLoadingUserBundle,
  } = useGetCurrentUserBundle(undefined, { enabled: isLoggedIn })

  const {
    data: challenge,
    error: challengeError,
    isLoading: isLoadingChallenge,
  } = useGetEntityChallenge(entityId, {
    enabled:
      entityType === EntityType.project &&
      Boolean(permissions?.canEdit) &&
      (area == null || area === 'challenge'),
  })

  const restrictionInformationRequest = useMemo(
    () => ({
      objectId: entityId,
      restrictableObjectType: RestrictableObjectType.ENTITY,
    }),
    [entityId],
  )
  const {
    data: fetchedRestrictionInformation,
    error: restrictionInformationError,
    isLoading: isLoadingRestrictionInformation,
  } = useGetRestrictionInformation(restrictionInformationRequest, {
    enabled: bundle != null && !bundle.restrictionInformation,
  })
  const restrictionInformation =
    bundle?.restrictionInformation ?? fetchedRestrictionInformation
  const dataFileHandle = getDataFileHandle(bundle)

  const downloadListStatsRequest = useMemo<AddToDownloadListStatsRequest>(
    () => ({
      concreteType:
        'org.sagebionetworks.repo.model.download.AddToDownloadListStatsRequest',
      request: {
        concreteType:
          'org.sagebionetworks.repo.model.download.AddToDownloadListRequest',
        parentId: entityId,
        recursive: true,
      },
    }),
    [entityId],
  )
  const { data: downloadListStats, isLoading: isLoadingDownloadListStats } =
    useGetAddToDownloadListStats(downloadListStatsRequest, {
      enabled:
        entityType != null &&
        isContainerOnFilesTab(entityType, area) &&
        Boolean(bundle?.hasChildren) &&
        isLoggedIn,
    })

  const { data: actionsRequired, isLoading: isLoadingActionsRequired } =
    useGetEntityActionsRequired(entityId, {
      // Explains why a signed-in user may not download a file they have no unmet access requirement for
      enabled:
        entity != null &&
        isFileEntity(entity) &&
        isLoggedIn &&
        permissions?.canDownload === false &&
        restrictionInformation?.hasUnmetAccessRequirement === false,
    })

  const isGridEnabled = useGetFeatureFlag(FeatureFlagEnum.SYNAPSE_GRID)

  const statesInput = getEntityActionStatesInput({
    bundle,
    area,
    isCurrentVersion,
    isLoggedIn,
    userBundle,
    isUserBundleError,
    challenge,
    challengeError,
    restrictionInformation,
    dataFileHandle,
    downloadListStats,
    actionsRequired: actionsRequired?.actions,
    isGridEnabled,
  })
  const entityTypeName = entityType
    ? getEntityTypeDisplayName(
        entityType,
        entity && isEntityView(entity) ? entity.viewTypeMask : undefined,
      )
    : ''

  const preflight = useEntityActionPreflight(permissions)
  const { handlers, dialogs: handlerDialogs } = useEntityActionHandlers({
    bundle,
    versionNumber,
    isCurrentVersion,
    entityTypeName,
    challengeId: statesInput?.challengeId,
    dataFileHandle,
    preflight,
    host,
  })
  const downloadActions = useEntityDownloadActions({
    bundle,
    restrictionInformation,
    isLoadingRestrictionInformation,
    restrictionInformationError,
    dataFileHandle,
  })

  const isWikiShown = entityType != null && isEntityWikiShown(entityType, area)
  const wikiPage = useMemo<WikiPageOrRootReference>(
    () => ({
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: entityId,
      wikiPageId,
    }),
    [entityId, wikiPageId],
  )
  const wikiPageActions = useWikiPageActions({
    wikiPage,
    // Until the entity's type is known, there is no wiki to look up
    entityType: entityType ?? EntityType.link,
    permissions: {
      canEdit: Boolean(permissions?.canEdit),
      canCertifiedUserEdit: Boolean(permissions?.canCertifiedUserEdit),
      canDelete: Boolean(permissions?.canDelete),
    },
    getWikiPagePath: host.getWikiPagePath,
    enabled: isWikiShown,
  })

  const actionConfiguration = getDefaultActionConfigurations()
  if (statesInput) {
    const states = getEntityActionStates(statesInput)
    for (const name of Object.keys(states) as EntityActionStateName[]) {
      actionConfiguration[name] = {
        ...states[name],
        ...handlers[name],
        ...downloadActions.actions[name],
      }
    }
  }
  for (const name of Object.keys(
    wikiPageActions.actions,
  ) as WikiPageActionName[]) {
    const wikiAction = wikiPageActions.actions[name]
    const visible = isWikiShown && wikiAction.visible
    actionConfiguration[name] = isHostOwnedEntityAction(name)
      ? { ...wikiAction, visible, onClick: undefined }
      : {
          ...wikiAction,
          visible,
          onClick: (e?: MouseEvent) =>
            preflight.runChecked(ENTITY_ACTION_GUARDS[name].preflight, () =>
              wikiAction.onClick?.(e),
            ),
        }
  }
  for (const name of Object.keys(hostActions ?? {}) as EntityActionName[]) {
    actionConfiguration[name] = {
      ...actionConfiguration[name],
      ...hostActions![name],
    }
  }
  // A host-owned action does nothing until the host supplies what it does
  for (const name of HOST_OWNED_ENTITY_ACTIONS) {
    const action = actionConfiguration[name]
    if (!action.onClick && !action.href) {
      actionConfiguration[name] = { ...action, visible: false }
    }
  }

  const menuConfiguration: MenuConfigurationMap = {
    DOWNLOAD: statesInput
      ? getDownloadMenuConfiguration(statesInput)
      : { visible: false },
    PRIMARY: { visible: true },
  }

  const layout = useMemo(
    // Links have no page, so their layout is empty; so is the layout of an entity not yet loaded
    () => getEntityActionMenuLayout(entityType ?? EntityType.link, area),
    [entityType, area],
  )

  const isLoading =
    isLoadingBundle ||
    isLoadingUserBundle ||
    isLoadingChallenge ||
    isLoadingDownloadListStats ||
    isLoadingActionsRequired ||
    downloadActions.isLoading

  const handledActionRequestId = useRef<number>(undefined)
  useEffect(() => {
    if (
      !actionRequest ||
      isLoading ||
      handledActionRequestId.current === actionRequest.id
    ) {
      return
    }
    handledActionRequestId.current = actionRequest.id
    const action = actionConfiguration[actionRequest.name]
    if (action.visible && !action.disabled) {
      action.onClick?.()
    }
  }, [actionRequest, isLoading, actionConfiguration])

  return {
    actionConfiguration,
    menuConfiguration,
    layout,
    dialogs: (
      <>
        {preflight.dialog}
        {handlerDialogs}
        {downloadActions.dialogs}
        {wikiPageActions.dialogs}
      </>
    ),
    addToDownloadListConfirmation:
      downloadActions.addToDownloadListConfirmation,
    isLoading,
  }
}

export default useEntityActions
