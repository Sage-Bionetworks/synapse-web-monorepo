import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import EntityPathBreadcrumbs from '@/components/entity/page/breadcrumbs/EntityPathBreadcrumbs'
import EntityPageTitleBar from '@/components/entity/page/title_bar/EntityPageTitleBar'
import EntityVersionHistory from '@/components/entity/page/versions/EntityVersionHistory'
import EntitySidebar from '@/components/EntitySidebar/EntitySidebar'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { isDockerRepository } from '@/utils/types/IsType'
import { Box } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { useCallback, useMemo, useState } from 'react'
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
}

/** The header of an entity shown inside a project tab: its path, title, menu, version history and details */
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
  } = props
  const { entity } = bundle
  const entityId = entity.id!
  const host = useEntityPageActionHost(projectId)
  // An old version is opened from its history, so the history stays in view while it is shown
  const [isVersionHistoryShown, setIsVersionHistoryShown] =
    useState(!isCurrentVersion)
  const toggleVersionHistory = useCallback(
    () => setIsVersionHistoryShown(shown => !shown),
    [],
  )

  const entityHostActions = useMemo<EntityActionConfigurationMap>(
    () => ({
      ...hostActions,
      SHOW_VERSION_HISTORY: { onClick: toggleVersionHistory },
    }),
    [hostActions, toggleVersionHistory],
  )

  return (
    <Box>
      <EntityPathBreadcrumbs
        path={bundle.path.path}
        area={area}
        currentName={
          isDockerRepository(entity) ? entity.repositoryName : undefined
        }
      />
      <Box className={styles.entityHeader}>
        <Box className={styles.entityMain}>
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
              onClose={() => setIsVersionHistoryShown(false)}
            />
          )}
        </Box>
        <EntitySidebar entityId={entityId} versionNumber={versionNumber} />
      </Box>
    </Box>
  )
}
