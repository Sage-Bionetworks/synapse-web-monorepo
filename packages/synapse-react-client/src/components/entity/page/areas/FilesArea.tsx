import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { SynapseErrorBoundary } from '@/components/error/ErrorBanner'
import FileEntityPreview from '@/components/FilePreview/FileEntityPreview'
import ForumTable from '@/components/Forum/ForumTable'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import EntityRefreshAlert from '@/components/entity/page/EntityRefreshAlert'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import { isContainerType } from '@/utils/functions/EntityTypeUtils'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { Box, Grid, Typography } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import EntityAreaLayout from './EntityAreaLayout'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'
import EntityProvenance from './EntityProvenance'
import EntityWiki from './EntityWiki'
import ExpandableSection from './ExpandableSection'
import FilesAreaUploadTarget from './FilesAreaUploadTarget'
import ProjectAreaList from './ProjectAreaList'

export const PREVIEW_TITLE = 'Preview'
export const FILE_PROVENANCE_TITLE = 'File Provenance'
export const FILE_PROVENANCE_HEIGHT = '200px'
export const EXPANDED_FILE_PROVENANCE_HEIGHT = '600px'
export const DISCUSSION_THREADS_LIMIT = 20

export function getDiscussionAboutTitle(name: string): string {
  return `Discussion about ${name}`
}

/** A file's preview (when the user can see its file), provenance, and the discussion threads that mention it */
function FileContent({ target }: EntityAreaProps) {
  const { bundle, isCurrentVersion, project } = target
  const navigate = useNavigate()
  const projectId = project.id
  const discussionTitle = getDiscussionAboutTitle(bundle.entity.name)
  return (
    <>
      <EntityWiki bundle={bundle} />
      <Grid container spacing={2}>
        {bundle.fileHandles.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <ExpandableSection title={PREVIEW_TITLE}>
              {() => (
                // A preview that fails to load says so in its place, leaving the rest of the tab
                <SynapseErrorBoundary>
                  <FileEntityPreview bundle={bundle} />
                </SynapseErrorBoundary>
              )}
            </ExpandableSection>
          </Grid>
        )}
        <Grid size={{ xs: 12, md: 6 }}>
          <ExpandableSection title={FILE_PROVENANCE_TITLE}>
            {expanded => (
              <Box className={styles.sectionContent}>
                <EntityProvenance
                  bundle={bundle}
                  projectId={projectId}
                  isCurrentVersion={isCurrentVersion}
                  height={
                    expanded
                      ? EXPANDED_FILE_PROVENANCE_HEIGHT
                      : FILE_PROVENANCE_HEIGHT
                  }
                  title={null}
                />
              </Box>
            )}
          </ExpandableSection>
        </Grid>
      </Grid>
      <section className={styles.section} aria-label={discussionTitle}>
        <Typography component="h4" className={styles.sectionTitle}>
          {discussionTitle}
        </Typography>
        <ForumTable
          entityId={bundle.entity.id!}
          limit={DISCUSSION_THREADS_LIMIT}
          noBackgroundColor
          onClickLink={(threadId, threadProjectId) =>
            void navigate(
              getDiscussionPath(threadProjectId ?? projectId, { threadId }),
            )
          }
          onViewForumClicked={() => void navigate(getDiscussionPath(projectId))}
        />
      </section>
    </>
  )
}

type FilesAreaContentProps = EntityAreaProps & {
  /** Host-owned actions of the tab's menu */
  hostActions: EntityActionConfigurationMap | undefined
}

/** A project's files and folders, or a folder (its wiki and contents) or file below its header */
function FilesAreaContent({ target, hostActions }: FilesAreaContentProps) {
  const { bundle, project } = target
  const navigate = useNavigate()
  if (bundle.entityType === EntityType.project) {
    return (
      <ProjectAreaList
        projectId={project.id}
        area="files"
        hostActions={hostActions}
      />
    )
  }
  return (
    <EntityAreaLayout target={target} area="files" hostActions={hostActions}>
      {isContainerType(bundle.entityType) ? (
        <>
          <EntityWiki bundle={bundle} />
          <EntityTreeTable
            rootId={bundle.entity.id!}
            showRootNode={false}
            onEntityIdClicked={childId =>
              void navigate(getSynapsePlacePath({ entityId: childId }))
            }
          />
        </>
      ) : (
        <FileContent target={target} />
      )}
    </EntityAreaLayout>
  )
}

/**
 * The Files tab: a project's files and folders, or a folder (its wiki and contents) or file (its wiki, preview,
 * provenance and discussion) below its header. Says when the entity has changed since the tab loaded it. Those who
 * may upload to the entity can drop files on the tab to upload them.
 */
export default function FilesArea({ target }: EntityAreaProps) {
  const { bundle, project } = target
  const entityId = bundle.entity.id!
  const host = useEntityPageActionHost(project.id)

  return (
    <FilesAreaUploadTarget bundle={bundle} host={host}>
      {hostActions => (
        <>
          <EntityRefreshAlert
            key={bundle.entity.etag}
            entityId={entityId}
            etag={bundle.entity.etag!}
            etagLoadedAt={target.bundleUpdatedAt}
            onRefresh={() => host.onEntityUpdated?.(entityId)}
            className={styles.refreshAlert}
          />
          <FilesAreaContent target={target} hostActions={hostActions} />
        </>
      )}
    </FilesAreaUploadTarget>
  )
}
