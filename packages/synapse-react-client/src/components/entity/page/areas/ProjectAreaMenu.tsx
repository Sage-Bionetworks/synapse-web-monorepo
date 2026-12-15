import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { Box } from '@mui/material'
import styles from './EntityAreas.module.scss'

export type ProjectAreaMenuProps = {
  projectId: string
  area: EntityArea
  /** The wiki page shown in the Wiki tab; undefined for the root page */
  wikiPageId?: string
  hostActions?: EntityActionConfigurationMap
}

/** The action menu of a project's tab, at the top right of the tab */
export default function ProjectAreaMenu(props: ProjectAreaMenuProps) {
  const { projectId, area, wikiPageId, hostActions } = props
  const host = useEntityPageActionHost(projectId)
  return (
    <Box className={styles.areaMenu}>
      <EntityPageActionMenu
        entityId={projectId}
        area={area}
        wikiPageId={wikiPageId}
        host={host}
        hostActions={hostActions}
      />
    </Box>
  )
}
