import SubmissionCommitList from '@/components/ChallengeSubmission/SubmissionCommitList'
import CopyToClipboardInput from '@/components/CopyToClipboardInput/CopyToClipboardInput'
import { isDockerRepository } from '@/utils/types/IsType'
import { Grid, Typography } from '@mui/material'
import { EntityAreaProps } from '../EntityAreaProps'
import styles from '../EntityAreas.module.scss'
import EntityProvenance from '../EntityProvenance'
import EntityWiki from '../EntityWiki'

export const DOCKER_PULL_COMMAND_TITLE = 'Docker Pull Command'
export const TAGS_TITLE = 'Tags'
export const DOCKER_PROVENANCE_HEIGHT = '400px'

export function getDockerPullCommand(repositoryName: string): string {
  return `docker pull ${repositoryName}`
}

/** A Docker repository's pull command, tags (newest first), wiki and provenance */
export default function DockerRepoContent({ target }: EntityAreaProps) {
  const { bundle, isCurrentVersion, project } = target
  const { entity } = bundle
  const repositoryName = isDockerRepository(entity)
    ? entity.repositoryName
    : entity.name
  return (
    <>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <section
            className={styles.section}
            aria-label={DOCKER_PULL_COMMAND_TITLE}
          >
            <Typography component="h4" className={styles.sectionTitle}>
              {DOCKER_PULL_COMMAND_TITLE}
            </Typography>
            <CopyToClipboardInput
              value={getDockerPullCommand(repositoryName)}
              inputWidth="100%"
            />
          </section>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <section className={styles.section} aria-label={TAGS_TITLE}>
            <Typography component="h4" className={styles.sectionTitle}>
              {TAGS_TITLE}
            </Typography>
            <SubmissionCommitList
              repository={{ ...entity, repositoryName }}
              title={null}
            />
          </section>
        </Grid>
      </Grid>
      <EntityWiki bundle={bundle} />
      <EntityProvenance
        bundle={bundle}
        projectId={project.id}
        isCurrentVersion={isCurrentVersion}
        height={DOCKER_PROVENANCE_HEIGHT}
      />
    </>
  )
}
