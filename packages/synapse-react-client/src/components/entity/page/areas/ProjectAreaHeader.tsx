import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { ENTITY_AREA_TITLES } from '@/components/entity/page/entityPageAreas'
import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import { Box, Typography } from '@mui/material'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export type ProjectAreaHeaderProps = {
  projectId: string
  area: EntityArea
  /** Host-owned actions of the tab's menu */
  hostActions?: EntityActionConfigurationMap
}

/** The top of a project's tab at the project level: the tab's title, with the tab's menu at the right */
export default function ProjectAreaHeader({
  projectId,
  area,
  hostActions,
}: ProjectAreaHeaderProps) {
  return (
    <Box className={styles.projectAreaHeader}>
      <Typography variant="headline2" component="h3">
        {ENTITY_AREA_TITLES[area]}
      </Typography>
      <ProjectAreaMenu
        projectId={projectId}
        area={area}
        hostActions={hostActions}
      />
    </Box>
  )
}
