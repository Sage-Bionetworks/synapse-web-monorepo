import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import { EntityActionRequest } from '@/components/entity/actions/useEntityActions'
import EntityPathBreadcrumbs from '@/components/entity/page/breadcrumbs/EntityPathBreadcrumbs'
import EntityPageTitleBar from '@/components/entity/page/title_bar/EntityPageTitleBar'
import EntityVersionHistory from '@/components/entity/page/versions/EntityVersionHistory'
import EntitySidebar from '@/components/EntitySidebar/EntitySidebar'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { isDockerRepository } from '@/utils/types/IsType'
import { Box } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { ReactNode, useCallback, useMemo, useState } from 'react'
import styles from './EntityPageHeader.module.scss'
import { useEntityPageActionHost } from './useEntityPageActionHost'

export type EntityPageEntityHeaderProps = {
  bundle: EntityBundle
  /** The project the entity is in */
  projectId: string
  /** The version shown; undefined for the current version */
  versionNumber?: number
  isCurrentVersion: boolean
  /** The tab the entity is shown in */
  area: EntityArea
  /** Host-owned actions of the entity's menu; the header supplies SHOW_VERSION_HISTORY */
  hostActions?: EntityActionConfigurationMap
  /** An action the page asks the entity's menu to run */
  actionRequest?: EntityActionRequest
  /** Whether the version history is shown; the header keeps this itself when omitted */
  isVersionHistoryShown?: boolean
  /** Shows or hides the version history while `isVersionHistoryShown` is given */
  onToggleVersionHistory?: () => void
  /** What the tab shows of the entity, below its title beside its sidebar */
  children?: ReactNode
}

/** Whether an entity's version history is shown when its page opens: an old version is opened from its history */
export function isVersionHistoryShownInitially(
  isCurrentVersion: boolean,
): boolean {
  return !isCurrentVersion
}

/**
 * An entity shown inside a project tab: its path, then its title, menu, version history and what the tab shows of it,
 * beside its details
 */
export default function EntityPageEntityHeader(
  props: EntityPageEntityHeaderProps,
) {
  const {
    bundle,
    projectId,
    versionNumber,
    isCurrentVersion,
    area,
    hostActions,
    actionRequest,
    isVersionHistoryShown: controlledIsVersionHistoryShown,
    onToggleVersionHistory,
    children,
  } = props
  const { entity } = bundle
  const entityId = entity.id!
  const host = useEntityPageActionHost(projectId)
  const [ownIsVersionHistoryShown, setOwnIsVersionHistoryShown] = useState(
    isVersionHistoryShownInitially(isCurrentVersion),
  )
  const isControlled = controlledIsVersionHistoryShown !== undefined
  const isVersionHistoryShown = isControlled
    ? controlledIsVersionHistoryShown
    : ownIsVersionHistoryShown
  const toggleVersionHistory = useCallback(() => {
    if (isControlled) {
      onToggleVersionHistory?.()
    } else {
      setOwnIsVersionHistoryShown(shown => !shown)
    }
  }, [isControlled, onToggleVersionHistory])

  const entityHostActions = useMemo<EntityActionConfigurationMap>(
    () => ({
      ...hostActions,
      SHOW_VERSION_HISTORY: { onClick: toggleVersionHistory },
    }),
    [hostActions, toggleVersionHistory],
  )

  return (
    <Box className={styles.entityHeader}>
      <Box className={styles.entityMain}>
        <EntityPathBreadcrumbs
          path={bundle.path.path}
          area={area}
          currentName={
            isDockerRepository(entity) ? entity.repositoryName : undefined
          }
        />
        <Box className={styles.entityBody}>
          <EntityPageTitleBar
            entityId={entityId}
            versionNumber={versionNumber}
            onToggleVersionHistory={toggleVersionHistory}
            actionMenu={
              <EntityPageActionMenu
                entityId={entityId}
                versionNumber={versionNumber}
                isCurrentVersion={isCurrentVersion}
                host={host}
                hostActions={entityHostActions}
                actionRequest={actionRequest}
              />
            }
          />
          {isVersionableEntity(entity) && isVersionHistoryShown && (
            <EntityVersionHistory
              entity={entity}
              entityType={bundle.entityType}
              versionNumber={versionNumber}
              isCurrentVersion={isCurrentVersion}
              permissions={bundle.permissions}
              onClose={toggleVersionHistory}
            />
          )}
          {children}
        </Box>
      </Box>
      <EntitySidebar entityId={entityId} versionNumber={versionNumber} />
    </Box>
  )
}
