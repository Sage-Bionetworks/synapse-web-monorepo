import FavoriteButton from '@/components/favorites/FavoriteButton'
import ProjectVisibilityChip from '@/components/ProjectVisibilityChip/ProjectVisibilityChip'
import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { Skeleton, Stack, Typography } from '@mui/material'
import styles from './EntityPageHeader.module.scss'

export type ProjectTitleBarProps = {
  projectId: string
}

/** The title of a project's page: its name and visibility, with its favorite star for a signed-in user */
export default function ProjectTitleBar(props: ProjectTitleBarProps) {
  const { projectId } = props
  const { isAuthenticated } = useSynapseContext()
  const { data: bundle, isLoading } = useGetEntityBundle(projectId)
  const showsVisibility = useGetFeatureFlag(
    FeatureFlagEnum.PROJECT_VISIBILITY_CHIP,
  )

  return (
    <Stack direction="row" className={styles.projectTitle}>
      {isAuthenticated && <FavoriteButton entityId={projectId} />}
      {isLoading ? (
        <Skeleton width={200}>
          <Typography component="h3" className={styles.projectName}>
            &nbsp;
          </Typography>
        </Skeleton>
      ) : (
        <Typography component="h3" className={styles.projectName}>
          {bundle?.entity.name}
        </Typography>
      )}
      {showsVisibility && <ProjectVisibilityChip entityId={projectId} />}
    </Stack>
  )
}
