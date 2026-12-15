import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import {
  getProjectListChildPath,
  getProjectListTypes,
  ProjectListArea,
} from '@/components/entity/page/entityPageAreas'
import { Box } from '@mui/material'
import { useNavigate } from 'react-router'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export type ProjectAreaListProps = {
  projectId: string
  area: ProjectListArea
}

/** A project's tab at the project level: the tab's menu and the project's children of the tab's types */
export default function ProjectAreaList({
  projectId,
  area,
}: ProjectAreaListProps) {
  const navigate = useNavigate()
  return (
    <Box className={styles.area}>
      <ProjectAreaMenu projectId={projectId} area={area} />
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
