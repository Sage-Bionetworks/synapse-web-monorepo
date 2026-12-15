import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { SynapseErrorBoundary } from '@/components/error/ErrorBanner'
import FileEntityPreview from '@/components/FilePreview/FileEntityPreview'
import { isContainerType } from '@/utils/functions/EntityTypeUtils'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { Grid } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'
import EntityAreaLayout from './EntityAreaLayout'
import { EntityAreaProps } from './EntityAreaProps'
import EntityProvenance from './EntityProvenance'
import EntityWiki from './EntityWiki'
import ExpandableSection from './ExpandableSection'
import ProjectAreaList from './ProjectAreaList'

export const PREVIEW_TITLE = 'Preview'
export const FILE_PROVENANCE_TITLE = 'File Provenance'
export const FILE_PROVENANCE_HEIGHT = '200px'
export const EXPANDED_FILE_PROVENANCE_HEIGHT = '600px'

/** A file's preview (when the user can see its file) and provenance */
function FileContent({ target }: EntityAreaProps) {
  const { bundle, isCurrentVersion, project } = target
  const projectId = project.id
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
            )}
          </ExpandableSection>
        </Grid>
      </Grid>
    </>
  )
}

/**
 * The Files tab: a project's files and folders, or a folder (its wiki and contents) or file (its wiki, preview and
 * provenance) below its header.
 */
export default function FilesArea({ target }: EntityAreaProps) {
  const { bundle, project } = target
  const navigate = useNavigate()
  if (bundle.entityType === EntityType.project) {
    return <ProjectAreaList projectId={project.id} area="files" />
  }
  return (
    <EntityAreaLayout target={target} area="files">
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
