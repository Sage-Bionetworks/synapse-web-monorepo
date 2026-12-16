import { Box } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import EntityAreaLayout from '../EntityAreaLayout'
import { EntityAreaProps } from '../EntityAreaProps'
import styles from '../EntityAreas.module.scss'
import ProjectAreaHeader from '../ProjectAreaHeader'
import DockerRepoContent from './DockerRepoContent'
import DockerRepoList from './DockerRepoList'

/** The Docker tab: at the project, its title, menu and repositories; at a repository, the repository */
export default function DockerArea({ target }: EntityAreaProps) {
  if (target.bundle.entityType !== EntityType.project) {
    return (
      <EntityAreaLayout target={target} area="docker">
        <DockerRepoContent target={target} />
      </EntityAreaLayout>
    )
  }
  const projectId = target.project.id
  return (
    <Box className={styles.area}>
      <ProjectAreaHeader projectId={projectId} area="docker" />
      <DockerRepoList projectId={projectId} />
    </Box>
  )
}
