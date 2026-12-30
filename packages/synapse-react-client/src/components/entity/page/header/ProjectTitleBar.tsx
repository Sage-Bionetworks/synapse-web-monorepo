import FavoriteButton from '@/components/favorites/FavoriteButton'
import IconSvg, { type2SvgIconName } from '@/components/IconSvg/IconSvg'
import ProjectVisibilityChip from '@/components/ProjectVisibilityChip/ProjectVisibilityChip'
import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { Skeleton, Stack, Typography } from '@mui/material'
import { ReactNode } from 'react'
import styles from './EntityPageHeader.module.scss'

export type ProjectTitleBarProps = {
  projectId: string
  /** The project's menu, shown at the right */
  actionMenu?: ReactNode
}

/** The title of a project's page: its icon, favorite star, name and visibility */
export default function ProjectTitleBar(props: ProjectTitleBarProps) {
  const { projectId, actionMenu } = props
  const { data: bundle, isLoading } = useGetEntityBundle(projectId)
  const showsVisibility = useGetFeatureFlag(
    FeatureFlagEnum.PROJECT_VISIBILITY_CHIP,
  )

  return (
    <Stack direction="row" className={styles.projectTitleBar}>
      <Stack direction="row" className={styles.projectTitle}>
        {bundle && (
          <IconSvg icon={type2SvgIconName[bundle.entityType]} wrap={false} />
        )}
        {isLoading ? (
          <Skeleton width={200}>
            <Typography variant="headline3" component="h3">
              &nbsp;
            </Typography>
          </Skeleton>
        ) : (
          <Typography variant="headline3" component="h3" sx={{ m: 0 }}>
            {bundle?.entity.name}
          </Typography>
        )}
        <FavoriteButton entityId={projectId} />
        {showsVisibility && <ProjectVisibilityChip entityId={projectId} />}
      </Stack>
      {actionMenu}
    </Stack>
  )
}
