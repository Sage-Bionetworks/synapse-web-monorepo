import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import {
  ENTITY_AREA_TITLES,
  getProjectListChildPath,
  getProjectListTypes,
  ProjectListArea,
} from '@/components/entity/page/entityPageAreas'
import { Box, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export type ProjectAreaListProps = {
  projectId: string
  area: ProjectListArea
  /** Host-owned actions of the tab's menu */
  hostActions?: EntityActionConfigurationMap
}

/**
 * A project's tab at the project level: the tab's menu and the project's children of the tab's types. The Files tab
 * heads its list with its title.
 */
export default function ProjectAreaList({
  projectId,
  area,
  hostActions,
}: ProjectAreaListProps) {
  const navigate = useNavigate()
  const menu = (
    <ProjectAreaMenu
      projectId={projectId}
      area={area}
      hostActions={hostActions}
    />
  )
  return (
    <Box className={styles.area}>
      {area === 'files' ? (
        <Box className={styles.projectAreaHeader}>
          <Typography variant="headline2" component="h3">
            {ENTITY_AREA_TITLES[area]}
          </Typography>
          {menu}
        </Box>
      ) : (
        menu
      )}
      <EntityTreeTable
        rootId={projectId}
        showRootNode={false}
        includeTypes={getProjectListTypes(area)}
        onEntityIdClicked={entityId =>
          void navigate(getProjectListChildPath(entityId, area))
        }
      />
    </Box>
  )
}
